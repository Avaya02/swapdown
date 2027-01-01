"""One workspace must never read or write another's rows, whatever the query says."""

import psycopg
import pytest

from swapdown.hosted.compare_store import start_run
from swapdown.hosted.database import Database, enter_workspace, migrate
from swapdown.hosted.label_schemas import LabelReply
from swapdown.hosted.label_store import save_label

from .samples import add_job, add_workspace, make_job

ACCOUNT_TABLES = {"workspaces", "users", "sessions", "api_keys", "migrations"}


def workspace_tables(database: Database) -> list[str]:
    with database.accounts.connection() as connection:
        rows = connection.execute("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")
        return sorted({row["tablename"] for row in rows} - ACCOUNT_TABLES)


def count(connection: psycopg.Connection, table: str) -> int:
    return connection.execute(f"SELECT count(*) AS rows FROM {table}").fetchone()["rows"]


def test_a_workspace_sees_its_own_rows_and_none_of_anothers(database: Database) -> None:
    first = add_workspace(database, "first")
    second = add_workspace(database, "second")
    job_id = add_job(database, first, make_job())
    reply = LabelReply(what_it_does="Sorts.", reason="Short list.", label="maybe", how_to_check="")
    with database.workspaces.connection() as connection:
        enter_workspace(connection, first)
        save_label(connection, job_id, reply, "Tiny", 2, 0.001)
        start_run(connection, job_id, 2)
    tables = workspace_tables(database)
    assert len(tables) == 10
    for table in tables:
        with database.workspaces.connection() as connection:
            enter_workspace(connection, first)
            assert count(connection, table) > 0, table
        with database.workspaces.connection() as connection:
            enter_workspace(connection, second)
            assert count(connection, table) == 0, table


def test_no_query_runs_without_a_workspace(database: Database) -> None:
    workspace_id = add_workspace(database, "first")
    add_job(database, workspace_id, make_job())
    for table in workspace_tables(database):
        with pytest.raises(psycopg.Error), database.workspaces.connection() as connection:
            count(connection, table)


def test_a_workspace_closes_when_its_transaction_ends(database: Database) -> None:
    workspace_id = add_workspace(database, "first")
    with database.workspaces.connection() as connection:
        enter_workspace(connection, workspace_id)
        assert count(connection, "jobs") == 0
        connection.commit()
        # The same connection serves other people next, so nothing may be left open.
        with pytest.raises(psycopg.Error):
            count(connection, "jobs")


def test_a_row_cannot_be_written_into_another_workspace(database: Database) -> None:
    first = add_workspace(database, "first")
    second = add_workspace(database, "second")
    with (
        pytest.raises(psycopg.errors.InsufficientPrivilege),
        database.workspaces.connection() as connection,
    ):
        enter_workspace(connection, first)
        connection.execute("INSERT INTO jobs (workspace_id, name) VALUES (%s, 'x')", [second])


def test_a_row_cannot_link_to_another_workspaces_job(database: Database) -> None:
    first = add_workspace(database, "first")
    second = add_workspace(database, "second")
    job_id = add_job(database, first, make_job())
    with (
        pytest.raises(psycopg.errors.ForeignKeyViolation),
        database.workspaces.connection() as connection,
    ):
        enter_workspace(connection, second)
        connection.execute(
            "INSERT INTO calls (source, job_id, trace_id, called_at, model, input, output) "
            "VALUES ('received', %s, 't', now(), 'm', 'i', 'o')",
            [job_id],
        )


def test_the_workspace_role_cannot_read_accounts(database: Database) -> None:
    workspace_id = add_workspace(database, "first")
    for table in ["workspaces", "users", "sessions", "api_keys"]:
        with (
            pytest.raises(psycopg.errors.InsufficientPrivilege),
            database.workspaces.connection() as connection,
        ):
            enter_workspace(connection, workspace_id)
            count(connection, table)


def test_migrations_run_once(database: Database) -> None:
    assert migrate(database.accounts.conninfo) == []
