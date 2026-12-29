"""The app's Postgres database: create its tables, connect, and open one workspace."""

from pathlib import Path
from uuid import UUID

import psycopg
from psycopg import Connection
from psycopg.rows import DictRow, dict_row
from psycopg_pool import ConnectionPool

MIGRATIONS_DIR = Path(__file__).parent / "migrations"


def migrate(url: str) -> list[str]:
    """Run every migration this database has not had yet, and return their names."""
    applied = []
    with psycopg.connect(url) as connection:
        connection.execute("CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY)")
        done = {name for (name,) in connection.execute("SELECT name FROM migrations")}
        for path in sorted(MIGRATIONS_DIR.glob("*.sql")):
            if path.name not in done:
                connection.execute(path.read_text(encoding="utf-8"))
                connection.execute("INSERT INTO migrations VALUES (%s)", [path.name])
                applied.append(path.name)
    return applied


def become_workspace_role(connection: Connection[DictRow]) -> None:
    """Give up the owner's rights, so Postgres applies the workspace rules to this connection."""
    connection.execute("SET ROLE swapdown_workspace")
    connection.commit()


class Database:
    """Two sets of connections: accounts for signing in, workspaces for everything else.

    Run migrate first: it makes the role the workspaces connections use.
    """

    def __init__(self, url: str) -> None:
        rows_as_dicts = {"row_factory": dict_row}
        # The check replaces connections that died when Postgres restarted.
        size = {"min_size": 1, "max_size": 5, "check": ConnectionPool.check_connection}
        self.accounts: ConnectionPool[Connection[DictRow]] = ConnectionPool(
            url, kwargs=rows_as_dicts, open=True, **size
        )
        self.workspaces: ConnectionPool[Connection[DictRow]] = ConnectionPool(
            url, kwargs=rows_as_dicts, configure=become_workspace_role, open=True, **size
        )

    def close(self) -> None:
        """Close every connection."""
        self.accounts.close()
        self.workspaces.close()


def enter_workspace(connection: Connection[DictRow], workspace_id: UUID) -> None:
    """Open one workspace until this transaction ends. Queries before this call fail."""
    connection.execute("SELECT set_config('app.workspace_id', %s, true)", [str(workspace_id)])
