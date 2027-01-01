"""What the app's pages read. Every route opens the signed-in person's workspace first."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query

from swapdown.hosted import comparison, deletion, jobs, traces
from swapdown.hosted.database import enter_workspace
from swapdown.hosted.exam_schemas import CaseDetail, CaseSummary, Comparison, RunDetail
from swapdown.hosted.schemas import (
    DeletedCalls,
    ExamplePage,
    JobSummary,
    Split,
    TraceDetail,
    TraceFilter,
    TracePage,
)
from swapdown.hosted.state import SignedIn, State
from swapdown.hosted.verdict import Rule
from swapdown.schemas import ChatExample

routes = APIRouter(prefix="/app-api")
PageNumber = Annotated[int, Query(ge=0, le=100_000)]


@routes.get("/jobs")
def list_jobs(account: SignedIn, state: State) -> list[JobSummary]:
    """The workspace's jobs, and how much it holds for each."""
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        return jobs.list_jobs(connection)


@routes.get("/traces")
def list_traces(
    account: SignedIn,
    state: State,
    model: str = "",
    search: str = "",
    job_id: UUID | None = None,
    page: PageNumber = 0,
) -> TracePage:
    """One page of traces, newest first."""
    wanted = TraceFilter(model=model, search=search.strip(), job_id=job_id, page=page)
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        return traces.list_traces(connection, wanted)


@routes.get("/traces/{call_id}")
def read_trace(call_id: UUID, account: SignedIn, state: State) -> TraceDetail:
    """The whole trace one call belongs to."""
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        trace = traces.get_trace(connection, call_id)
    if trace is None:
        raise HTTPException(404, "No such trace.")
    return trace


@routes.delete("/traces/{call_id}")
def delete_trace(call_id: UUID, account: SignedIn, state: State) -> DeletedCalls:
    """Delete the whole trace one call belongs to, if it was sent with the key."""
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        deleted = deletion.delete_trace(connection, call_id)
    if not deleted:
        raise HTTPException(404, "No such received trace.")
    return DeletedCalls(deleted=deleted)


@routes.delete("/calls")
def delete_received_calls(account: SignedIn, state: State) -> DeletedCalls:
    """Delete every call that was sent with the key. Imported calls stay."""
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        return DeletedCalls(deleted=deletion.delete_received(connection))


@routes.get("/jobs/{job_id}/examples")
def list_examples(
    job_id: UUID, account: SignedIn, state: State, split: Split = "train", page: PageNumber = 0
) -> ExamplePage:
    """One page of a job's training examples."""
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        return jobs.list_examples(connection, job_id, split, page)


@routes.get("/examples/{example_id}")
def read_example(example_id: UUID, account: SignedIn, state: State) -> ChatExample:
    """One training example in full."""
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        example = jobs.get_example(connection, example_id)
    if example is None:
        raise HTTPException(404, "No such example.")
    return example


@routes.get("/jobs/{job_id}/runs")
def list_runs(job_id: UUID, account: SignedIn, state: State) -> list[RunDetail]:
    """A job's training runs."""
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        return jobs.list_runs(connection, job_id)


@routes.get("/jobs/{job_id}/comparison")
def read_comparison(job_id: UUID, account: SignedIn, state: State) -> Comparison:
    """Every model on the job's newest exam, with the verdict."""
    rule = Rule(
        max_drop=state.config.hosted.max_score_drop,
        min_cases=state.config.go_live.min_exam_size,
        gpu_usd_per_month=state.config.hosted.gpu_usd_per_month,
    )
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        found = comparison.load_comparison(connection, job_id, rule)
    if found is None:
        raise HTTPException(404, "This job has no exam yet.")
    return found


@routes.get("/exams/{exam_id}/cases")
def list_cases(exam_id: UUID, account: SignedIn, state: State) -> list[CaseSummary]:
    """Every question on one exam."""
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        return comparison.list_cases(connection, exam_id)


@routes.get("/cases/{case_id}")
def read_case(case_id: UUID, account: SignedIn, state: State) -> CaseDetail:
    """One question with its answer key and every model's answer."""
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        case = comparison.get_case(connection, case_id)
    if case is None:
        raise HTTPException(404, "No such exam case.")
    return case
