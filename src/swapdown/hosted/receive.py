"""The address customers send copies of their calls to. Nothing here calls a model."""

from fastapi import APIRouter, HTTPException, Request
from psycopg import DataError

from swapdown.calls import LogRow
from swapdown.hosted.accounts import workspace_for_key
from swapdown.hosted.calls import read_log_row, receive_call
from swapdown.hosted.database import enter_workspace
from swapdown.hosted.schemas import SavedCall
from swapdown.hosted.state import State

routes = APIRouter()


@routes.post("/v1/calls")
def receive(row: LogRow, request: Request, state: State) -> SavedCall:
    """Save a copy of one call in the workspace its key belongs to."""
    scheme, _, key = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer":
        raise HTTPException(401, "Send your key as: Authorization: Bearer <key>")
    with state.database.accounts.connection() as connection:
        workspace_id = workspace_for_key(connection, key.strip())
    if workspace_id is None:
        raise HTTPException(401, "This key is not valid. Make a new one on the Connect page.")
    if not row.input and not row.messages:
        raise HTTPException(422, 'A call needs an "input" or "messages".')
    call = read_log_row(row)
    try:
        with state.database.workspaces.connection() as connection:
            enter_workspace(connection, workspace_id)
            is_new = receive_call(connection, call)
    except DataError as error:
        raise HTTPException(422, f"This call can't be stored: {error}") from error
    return SavedCall(trace_id=call.trace_id, is_new=is_new)
