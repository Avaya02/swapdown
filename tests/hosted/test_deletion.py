"""Received calls are deleted on time and on request. Nothing else ever is."""

from uuid import UUID

import psycopg
import pytest

from swapdown.hosted.database import Database, enter_workspace
from swapdown.hosted.deletion import delete_old_calls

from .samples import add_job, make_job
from .test_app import make_key, sign_in


def workspace_of(client) -> UUID:
    return client.get("/app-api/me").json()["workspace_id"]


def send(client, trace_id: str) -> None:
    call = {"trace_id": trace_id, "input": "Hi", "output": "Hello"}
    assert client.post("/v1/calls", json=call, headers=make_key(client)).status_code == 200


def saved_calls(client) -> list[dict]:
    traces = client.get("/app-api/traces").json()["traces"]
    found = []
    for trace in traces:
        found += client.get(f"/app-api/traces/{trace['id']}").json()["calls"]
    return found


def test_a_person_can_delete_one_received_trace_or_all(database: Database) -> None:
    client = sign_in(database, "team")
    add_job(database, workspace_of(client), make_job())
    for trace_id in ("one", "two", "three"):
        send(client, trace_id)
    received = [call for call in saved_calls(client) if call["source"] == "received"]
    path = f"/app-api/traces/{received[0]['id']}"
    assert client.delete(path).json() == {"deleted": 1}
    assert client.get(path).status_code == client.delete(path).status_code == 404
    assert client.delete("/app-api/calls").json() == {"deleted": 2}
    assert [call["source"] for call in saved_calls(client)] == ["imported", "imported"]
    imported = saved_calls(client)[0]["id"]
    assert client.delete(f"/app-api/traces/{imported}").status_code == 404


def test_nobody_can_delete_another_workspaces_call(database: Database) -> None:
    owner, stranger = sign_in(database, "owner"), sign_in(database, "stranger")
    send(owner, "one")
    call_id = saved_calls(owner)[0]["id"]
    assert stranger.delete(f"/app-api/traces/{call_id}").status_code == 404
    assert stranger.delete("/app-api/calls").json() == {"deleted": 0}
    assert len(saved_calls(owner)) == 1


def test_postgres_itself_refuses_to_delete_an_imported_call(database: Database) -> None:
    client = sign_in(database, "team")
    workspace_id = workspace_of(client)
    add_job(database, workspace_id, make_job())
    with database.workspaces.connection() as connection:
        enter_workspace(connection, workspace_id)
        assert connection.execute("DELETE FROM calls").rowcount == 0
    with (
        pytest.raises(psycopg.errors.InsufficientPrivilege),
        database.workspaces.connection() as connection,
    ):
        enter_workspace(connection, workspace_id)
        connection.execute("DELETE FROM jobs")


def test_old_received_calls_are_deleted_in_every_workspace(database: Database) -> None:
    clients = [sign_in(database, "first"), sign_in(database, "second")]
    for client in clients:
        add_job(database, workspace_of(client), make_job())
        send(client, "old")
    with database.accounts.connection() as connection:
        connection.execute("UPDATE calls SET saved_at = now() - interval '31 days'")
    for client in clients:
        send(client, "new")
    assert delete_old_calls(database, keep_days=30) == 2
    for client in clients:
        sources = sorted(call["source"] for call in saved_calls(client))
        assert sources == ["imported", "imported", "received"]
