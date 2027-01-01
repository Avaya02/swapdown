"""The two routes behind a job's label. A job is read only when someone asks for it."""

import logging
from uuid import UUID

from fastapi import APIRouter, HTTPException

from swapdown.hosted.clean import clean
from swapdown.hosted.database import enter_workspace
from swapdown.hosted.label import ask_for_label
from swapdown.hosted.label_schemas import JobLabel, LabelOptions
from swapdown.hosted.label_store import read_job, save_label
from swapdown.hosted.state import HostedState, SignedIn, State
from swapdown.models.base import ModelError

routes = APIRouter(prefix="/app-api")
logger = logging.getLogger(__name__)


def reader_name(state: HostedState) -> str | None:
    """What customers see as the name of the model that reads their calls."""
    return state.config.get_model(state.job_reader.name).label if state.job_reader else None


@routes.get("/label-options")
def read_options(account: SignedIn, state: State) -> LabelOptions:
    """What labelling a job would send, and to whom, so a page can ask first."""
    limits = state.config.hosted
    return LabelOptions(
        reader=reader_name(state), min_calls=limits.label_min_calls, samples=limits.label_samples
    )


@routes.post("/jobs/{job_id}/label")
def label_job(job_id: UUID, account: SignedIn, state: State) -> JobLabel:
    """Send a few of this job's calls to the model, and keep the label it gives."""
    limits = state.config.hosted
    read_by = reader_name(state)
    if read_by is None:
        raise HTTPException(404, "This server can't check jobs.")
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        job = read_job(connection, job_id, limits.label_samples)
    if job is None:
        raise HTTPException(404, "No such job.")
    if job.facts.calls < limits.label_min_calls:
        raise HTTPException(409, f"A job needs {limits.label_min_calls} calls to be checked.")
    if not state.label_limiter.allow(str(account.workspace_id)):
        raise HTTPException(429, f"At most {limits.labels_per_day} checks a day.")
    try:
        # No connection is held here, because the model may take a while.
        reply, cost_usd = ask_for_label(state.job_reader, job)
    except ModelError as error:
        logger.warning("Labelling a job failed: %s", error)
        raise HTTPException(
            502, "The model gave no usable answer. Try again in a minute."
        ) from error
    reply = clean(reply, state.find_names)
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, account.workspace_id)
        return save_label(connection, job_id, reply, read_by, len(job.samples), cost_usd)
