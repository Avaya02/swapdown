"""The routes behind "Compare models". A job's calls are sent only when someone asks for it."""

import threading
from dataclasses import dataclass
from uuid import UUID

from fastapi import APIRouter, HTTPException
from psycopg import Connection
from psycopg.rows import DictRow

from swapdown.config import HostedSettings
from swapdown.hosted.accounts import is_invited
from swapdown.hosted.compare_run import Order, run_comparison
from swapdown.hosted.compare_schemas import CompareOptions, CompareRun, JobVolume
from swapdown.hosted.compare_store import (
    count_questions,
    count_recent_runs,
    newest_run,
    pick_questions,
    start_run,
)
from swapdown.hosted.comparer import Comparer
from swapdown.hosted.database import enter_workspace
from swapdown.hosted.free_compare import find_free_problem, lock_free_runs
from swapdown.hosted.jobs import set_volume
from swapdown.hosted.schemas import Account
from swapdown.hosted.state import HostedState, SignedIn, State

routes = APIRouter(prefix="/app-api")


@dataclass(frozen=True)
class Plan:
    """What comparing one job would do, and with which models. None when this server has no keys."""

    options: CompareOptions
    comparer: Comparer | None
    asking_usd: float


def make_plan(state: HostedState, account: Account, job_id: UUID) -> Plan:
    """What comparing would do for this job, and whether this workspace may."""
    limits = state.config.hosted
    comparer = state.comparer
    free_problem = ""
    with (
        state.database.accounts.connection() as accounts,
        state.database.workspaces.connection() as connection,
    ):
        enter_workspace(connection, account.workspace_id)
        # We pay for every comparison, so a stranger who signed up gets one small one.
        is_free = not is_invited(accounts, account.workspace_id)
        found = count_questions(connection, job_id)
        run = newest_run(connection, job_id)
        questions = min(found.usable_calls, limits.compare_samples)
        if comparer and is_free:
            comparer = comparer.only_free()
        asking_usd = comparer.estimate_asking_usd(found, questions) if comparer else 0.0
        if is_free:
            free_problem = find_free_problem(accounts, connection, limits, asking_usd)
    candidates = comparer.without(found.todays_model) if comparer else []
    options = CompareOptions(
        is_open=comparer is not None,
        is_free=is_free,
        free_problem=free_problem,
        todays_model=found.todays_model,
        usable_calls=found.usable_calls,
        min_calls=limits.compare_min_calls,
        questions=questions,
        candidates=[model.settings.label for model in candidates],
        grader=comparer.grader_label if comparer else "",
        estimate_usd=comparer.estimate_usd(found, questions) if comparer else 0.0,
        newest_run=run,
    )
    return Plan(options, comparer, asking_usd)


def refuse_early(options: CompareOptions, limits: HostedSettings) -> None:
    """Stop a comparison that can't start, and say why."""
    if not options.is_open:
        raise HTTPException(404, "This server can't compare models.")
    if options.usable_calls < limits.compare_min_calls:
        raise HTTPException(409, f"It takes {limits.compare_min_calls} different calls to compare.")
    if options.estimate_usd > limits.compare_max_usd:
        most = f"${limits.compare_max_usd:.2f}"
        raise HTTPException(409, f"These calls are too long: comparing may cost at most {most}.")


def find_limit(
    accounts: Connection[DictRow],
    connection: Connection[DictRow],
    limits: HostedSettings,
    plan: Plan,
) -> str:
    """Which limit on how many comparisons start is reached, or nothing when none is."""
    if plan.options.is_free:
        return find_free_problem(accounts, connection, limits, plan.asking_usd)
    if count_recent_runs(connection) >= limits.compares_per_day:
        return f"At most {limits.compares_per_day} comparisons a day."
    return ""


def begin(
    state: HostedState, account: Account, job_id: UUID, plan: Plan
) -> tuple[CompareRun, Order]:
    """Note that a comparison started and pick its questions, or refuse when a limit is reached."""
    limits = state.config.hosted
    is_free = plan.options.is_free
    with state.database.accounts.connection() as accounts:
        if is_free:
            # Held until the new run is saved, so two at once can't both take the last one.
            lock_free_runs(accounts)
        with state.database.workspaces.connection() as connection:
            enter_workspace(connection, account.workspace_id)
            problem = find_limit(accounts, connection, limits, plan)
            if problem:
                raise HTTPException(429, problem)
            questions = pick_questions(connection, job_id, limits.compare_samples)
            run_id = start_run(connection, job_id, len(questions))
            if run_id is None:
                raise HTTPException(409, "Another comparison is still running. Wait for it to end.")
            run = newest_run(connection, job_id)
    order = Order(
        workspace_id=account.workspace_id,
        job_id=job_id,
        run_id=run_id,
        todays_model=plan.options.todays_model,
        questions=questions,
        workers=limits.compare_workers,
        max_usd=limits.compare_max_usd,
        max_asking_usd=limits.free_compare_max_usd if is_free else limits.compare_max_usd,
    )
    return run, order


@routes.get("/jobs/{job_id}/compare")
def show_options(job_id: UUID, account: SignedIn, state: State) -> CompareOptions:
    """What comparing would send, to whom and for how much, and how the newest one is going."""
    return make_plan(state, account, job_id).options


@routes.post("/jobs/{job_id}/compare", status_code=202)
def start_comparison(job_id: UUID, account: SignedIn, state: State) -> CompareRun:
    """Start asking other models this job's questions. It goes on after the reply."""
    plan = make_plan(state, account, job_id)
    refuse_early(plan.options, state.config.hosted)
    run, order = begin(state, account, job_id, plan)
    work = (state.database, state.find_names, plan.comparer, order)
    threading.Thread(target=run_comparison, args=work, daemon=True).start()
    return run


@routes.post("/jobs/{job_id}/volume", status_code=204)
def save_volume(job_id: UUID, volume: JobVolume, account: SignedIn, state: State) -> None:
    """Remember how many times a month a job runs."""
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        if not set_volume(connection, job_id, volume.calls_per_month):
            raise HTTPException(404, "No such job.")
