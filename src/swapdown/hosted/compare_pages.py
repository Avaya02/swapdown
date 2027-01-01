"""The routes behind "Compare models". A job's calls are sent only when someone asks for it."""

import threading
from uuid import UUID

from fastapi import APIRouter, HTTPException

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
from swapdown.hosted.database import enter_workspace
from swapdown.hosted.jobs import set_volume
from swapdown.hosted.schemas import Account
from swapdown.hosted.state import HostedState, SignedIn, State

routes = APIRouter(prefix="/app-api")


def read_options(state: HostedState, account: Account, job_id: UUID) -> CompareOptions:
    """What comparing would do for this job, and whether this workspace may."""
    limits = state.config.hosted
    with state.database.accounts.connection() as connection:
        # Each comparison costs us money, so a stranger who signed up can't start one.
        is_open = state.comparer is not None and is_invited(connection, account.workspace_id)
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        found = count_questions(connection, job_id)
        run = newest_run(connection, job_id)
    questions = min(found.usable_calls, limits.compare_samples)
    comparer = state.comparer if is_open else None
    candidates = comparer.without(found.todays_model) if comparer else []
    return CompareOptions(
        is_open=is_open,
        todays_model=found.todays_model,
        usable_calls=found.usable_calls,
        min_calls=limits.compare_min_calls,
        questions=questions,
        candidates=[model.settings.label for model in candidates],
        grader=comparer.grader_label if comparer else "",
        estimate_usd=comparer.estimate_usd(found, questions) if comparer else 0.0,
        newest_run=run,
    )


@routes.get("/jobs/{job_id}/compare")
def show_options(job_id: UUID, account: SignedIn, state: State) -> CompareOptions:
    """What comparing would send, to whom and for how much, and how the newest one is going."""
    return read_options(state, account, job_id)


@routes.post("/jobs/{job_id}/compare", status_code=202)
def start_comparison(job_id: UUID, account: SignedIn, state: State) -> CompareRun:
    """Start asking other models this job's questions. It goes on after the reply."""
    limits = state.config.hosted
    options = read_options(state, account, job_id)
    if not options.is_open:
        raise HTTPException(404, "This workspace can't compare models.")
    if options.usable_calls < limits.compare_min_calls:
        raise HTTPException(409, f"It takes {limits.compare_min_calls} different calls to compare.")
    if options.estimate_usd > limits.compare_max_usd:
        most = f"${limits.compare_max_usd:.2f}"
        raise HTTPException(409, f"These calls are too long: comparing may cost at most {most}.")
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        if count_recent_runs(connection) >= limits.compares_per_day:
            raise HTTPException(429, f"At most {limits.compares_per_day} comparisons a day.")
        questions = pick_questions(connection, job_id, limits.compare_samples)
        run_id = start_run(connection, job_id, len(questions))
        if run_id is None:
            raise HTTPException(409, "Another comparison is still running. Wait for it to end.")
        run = newest_run(connection, job_id)
    order = Order(
        workspace_id=account.workspace_id,
        job_id=job_id,
        run_id=run_id,
        todays_model=options.todays_model,
        questions=questions,
        workers=limits.compare_workers,
        max_usd=limits.compare_max_usd,
    )
    work = (state.database, state.find_names, state.comparer, order)
    threading.Thread(target=run_comparison, args=work, daemon=True).start()
    return run


@routes.post("/jobs/{job_id}/volume", status_code=204)
def save_volume(job_id: UUID, volume: JobVolume, account: SignedIn, state: State) -> None:
    """Remember how many times a month a job runs."""
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        if not set_volume(connection, job_id, volume.calls_per_month):
            raise HTTPException(404, "No such job.")
