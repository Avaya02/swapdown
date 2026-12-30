"""The address customers send copies of their calls to. Nothing here sends a call anywhere."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from psycopg import DataError

from swapdown.calls import LogRow
from swapdown.hosted.accounts import workspace_for_key
from swapdown.hosted.calls import read_log_row, receive_call
from swapdown.hosted.clean import clean_call
from swapdown.hosted.database import enter_workspace
from swapdown.hosted.limits import is_day_full
from swapdown.hosted.schemas import NewCall, SavedCall
from swapdown.hosted.state import HostedState, State, hosted_state

routes = APIRouter()
LONGEST_NAME = 200


def key_workspace(request: Request) -> UUID:
    """The workspace this request's key belongs to, or a 401."""
    scheme, _, key = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer":
        raise HTTPException(401, "Send your key as: Authorization: Bearer <key>")
    with hosted_state(request).database.accounts.connection() as connection:
        workspace_id = workspace_for_key(connection, key.strip())
    if workspace_id is None:
        raise HTTPException(401, "This key is not valid. Make a new one on the Connect page.")
    return workspace_id


def check_limits(state: HostedState, workspace_id: UUID) -> None:
    """Stop with a 429 when a workspace has sent too much this minute or today."""
    limits = state.config.hosted
    if not state.call_limiter.allow(str(workspace_id)):
        raise HTTPException(429, f"At most {limits.calls_per_minute} calls a minute.")
    with state.database.workspaces.connection() as connection:
        enter_workspace(connection, workspace_id)
        is_full = is_day_full(connection, limits.calls_per_day, limits.megabytes_per_day * 10**6)
    if is_full:
        most = f"{limits.calls_per_day} calls or {limits.megabytes_per_day} MB"
        raise HTTPException(429, f"At most {most} a day. Try again tomorrow.")


def check_row(row: LogRow) -> None:
    """Stop with a 422 when a call has no input, or a name too long to list."""
    if not row.input and not row.messages:
        raise HTTPException(422, 'A call needs an "input" or "messages".')
    if max(map(len, [row.trace_id, row.run_id, row.model, row.step])) > LONGEST_NAME:
        names = "trace_id, run_id, model and step"
        raise HTTPException(422, f"{names} may have {LONGEST_NAME} characters.")


def without_details(state: HostedState, call: NewCall) -> NewCall:
    """Clean a call, or stop with a 503 when too many are being cleaned already."""
    if not state.room.acquire(blocking=False):
        raise HTTPException(503, "Busy. Try again in a minute.", {"Retry-After": "60"})
    try:
        return clean_call(call, state.find_names)
    finally:
        state.room.release()


@routes.post("/v1/calls")
def receive(
    row: LogRow, workspace_id: Annotated[UUID, Depends(key_workspace)], state: State
) -> SavedCall:
    """Save a copy of one call, without personal details, in the workspace its key belongs to."""
    check_row(row)
    check_limits(state, workspace_id)
    call = without_details(state, read_log_row(row))
    try:
        with state.database.workspaces.connection() as connection:
            enter_workspace(connection, workspace_id)
            is_new = receive_call(connection, call)
    except DataError as error:
        raise HTTPException(422, f"This call can't be stored: {error}") from error
    return SavedCall(trace_id=call.trace_id, is_new=is_new)
