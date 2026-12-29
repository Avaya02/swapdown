"""Delete received calls: after a set time, or when the customer asks. Imported ones stay."""

import logging
import threading
from datetime import timedelta
from uuid import UUID

from psycopg import Connection
from psycopg.rows import DictRow

from swapdown.hosted.database import Database, enter_workspace

SECONDS_PER_HOUR = 3600
logger = logging.getLogger(__name__)


def delete_call(connection: Connection[DictRow], call_id: UUID) -> bool:
    """Delete one received call. False when this workspace has no such received call."""
    query = "DELETE FROM calls WHERE id = %s AND source = 'received'"
    return connection.execute(query, [call_id]).rowcount == 1


def delete_received(connection: Connection[DictRow], older_than_days: int = 0) -> int:
    """Delete the open workspace's received calls and return how many there were."""
    # By the time we saved it, because the sender chooses the call's own time.
    query = "DELETE FROM calls WHERE source = 'received' AND saved_at <= now() - %s"
    return connection.execute(query, [timedelta(days=older_than_days)]).rowcount


def delete_old_calls(database: Database, keep_days: int) -> int:
    """Delete every workspace's received calls that are too old, one workspace at a time."""
    with database.accounts.connection() as connection:
        workspaces = connection.execute("SELECT id FROM workspaces").fetchall()
    deleted = 0
    for workspace in workspaces:
        with database.workspaces.connection() as connection:
            enter_workspace(connection, workspace["id"])
            deleted += delete_received(connection, keep_days)
    return deleted


def keep_deleting(database: Database, keep_days: int, stopped: threading.Event) -> None:
    """Delete old calls now and every hour, until the server stops."""
    while not stopped.is_set():
        try:
            delete_old_calls(database, keep_days)
        except Exception:
            # One failed hour must not end the promise to delete.
            logger.exception("Deleting old calls failed. Trying again in an hour.")
        stopped.wait(SECONDS_PER_HOUR)
