"""The one free comparison of an account nobody invited, and the limits on what they all cost us."""

from psycopg import Connection
from psycopg.rows import DictRow

from swapdown.config import HostedSettings

USED = "You have used your free comparison. More are by invitation for now."
ALL_TAKEN = "Today's free comparisons are all taken. Try again tomorrow."
TOO_LONG = "This job's calls are too long for a free comparison."


def lock_free_runs(accounts: Connection[DictRow]) -> None:
    """Make other free comparisons wait to start until this transaction ends."""
    accounts.execute("SELECT pg_advisory_xact_lock(hashtext('free comparisons'))")


def count_free_runs(accounts: Connection[DictRow]) -> int:
    """How many free comparisons everyone together started in the last 24 hours."""
    row = accounts.execute(
        """
        SELECT count(*) AS runs
        FROM comparisons JOIN workspaces ON workspaces.id = comparisons.workspace_id
        WHERE NOT is_invited AND started_at > now() - interval '1 day'
        """
    ).fetchone()
    return row["runs"]


def has_used_free_run(connection: Connection[DictRow]) -> bool:
    """Whether the open workspace had its comparison. One that failed does not use it up."""
    query = "SELECT EXISTS (SELECT FROM comparisons WHERE state <> 'failed') AS has_used"
    return connection.execute(query).fetchone()["has_used"]


def find_free_problem(
    accounts: Connection[DictRow],
    connection: Connection[DictRow],
    limits: HostedSettings,
    asking_usd: float,
) -> str:
    """Why the open workspace can't have a free comparison now, or nothing when it can."""
    if has_used_free_run(connection):
        return USED
    if asking_usd > limits.free_compare_max_usd:
        return TOO_LONG
    if count_free_runs(accounts) >= limits.free_compares_per_day:
        return ALL_TAKEN
    return ""
