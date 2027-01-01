"""Labelling a job over HTTP: only when asked, only your own, and never saved with a name in it."""

import json

from fastapi.testclient import TestClient

from swapdown.config import Config, HostedSettings, ModelSettings
from swapdown.hosted.accounts import invite
from swapdown.hosted.app import create_app
from swapdown.hosted.database import Database

from .samples import find_asha
from .test_app import make_key
from .test_label import REPLY, FakeReader

READER = ModelSettings(provider="gemini", model_id="tiny", label="Tiny by Acme")


def sign_in(
    database: Database, reader: FakeReader | None, name: str = "team", **limits: int
) -> TestClient:
    """A browser signed in as you@<name>, on a server with this reader."""
    with database.accounts.connection() as connection:
        password = invite(connection, f"you@{name}", name)
    hosted = HostedSettings(label_min_calls=3, label_samples=2, **limits)
    config = Config(models={"job-reader": READER}, hosted=hosted)
    client = TestClient(create_app(config, database, find_asha, job_reader=reader))
    body = {"email": f"you@{name}", "password": password}
    assert client.post("/app-api/login", json=body).status_code == 204
    return client


def send_calls(client: TestClient, count: int, **fields: object) -> str:
    """Send calls of one job, a second apart, and return the job's id."""
    headers = make_key(client)
    for number in range(count):
        messages = [
            {"role": "system", "content": "Sort the ticket."},
            {"role": "user", "content": f"Ticket {number}"},
        ]
        call = {"step": "Sort", "messages": messages, "output": "billing"}
        call["created_at"] = f"2026-01-01T00:00:{number:02}Z"
        assert client.post("/v1/calls", json=call | fields, headers=headers).status_code == 200
    return client.get("/app-api/jobs").json()[0]["id"]


def test_a_job_is_read_only_when_asked_and_its_label_is_kept(database: Database) -> None:
    reader = FakeReader(json.dumps(REPLY))
    client = sign_in(database, reader)
    job_id = send_calls(client, 6, cost_usd=0.5)
    assert client.get("/app-api/jobs").json()[0]["label"] is None
    assert reader.sent == []
    assert client.get("/app-api/label-options").json() == {
        "reader": "Tiny by Acme",
        "min_calls": 3,
        "samples": 2,
    }
    label = client.post(f"/app-api/jobs/{job_id}/label").json()
    assert (label["label"], label["read_by"], label["calls_read"]) == (
        "worth testing",
        "Tiny by Acme",
        2,
    )
    assert client.get("/app-api/jobs").json()[0]["label"] == label
    sent = json.loads(reader.sent[0])
    assert sent["instructions"] == "Sort the ticket."
    # One call from each half of the job's calls.
    assert [sample["question"] for sample in sent["samples"]] == [
        "user: Ticket 0",
        "user: Ticket 3",
    ]
    assert sent["facts"] == {
        "calls": 6,
        "calls_with_tools": 0,
        "calls_that_continue_a_chat": 0,
        "different_answers": 1,
        "total_cost_usd": 3.0,
    }


def test_the_newest_label_is_shown(database: Database) -> None:
    reader = FakeReader(json.dumps(REPLY))
    client = sign_in(database, reader)
    job_id = send_calls(client, 3)
    client.post(f"/app-api/jobs/{job_id}/label")
    reader.text = json.dumps(REPLY | {"label": "maybe"})
    client.post(f"/app-api/jobs/{job_id}/label")
    assert client.get("/app-api/jobs").json()[0]["label"]["label"] == "maybe"


def test_tools_and_chats_are_counted(database: Database) -> None:
    reader = FakeReader(json.dumps(REPLY))
    client = sign_in(database, reader)
    send_calls(client, 1, tools=[{"function": {"name": "find_order"}}])
    chat = [{"role": "user", "content": "Hi"}, {"role": "assistant", "content": "Hello"}]
    send_calls(client, 1, messages=chat)
    quoted = [{"role": "user", "content": 'I wrote "role": "assistant" and "role": "tool"'}]
    job_id = send_calls(client, 1, messages=quoted)
    client.post(f"/app-api/jobs/{job_id}/label")
    facts = json.loads(reader.sent[0])["facts"]
    assert (facts["calls_with_tools"], facts["calls_that_continue_a_chat"]) == (1, 1)
    # No cost was sent, so it is unknown and not $0.
    assert facts["total_cost_usd"] is None


def test_a_name_in_the_reply_is_not_saved(database: Database) -> None:
    reader = FakeReader(json.dumps(REPLY | {"reason": "It answers Asha Rao at asha@team.com."}))
    client = sign_in(database, reader)
    job_id = send_calls(client, 3)
    label = client.post(f"/app-api/jobs/{job_id}/label").json()
    assert "Asha" not in label["reason"] and "@" not in label["reason"]


def test_a_job_with_too_few_calls_is_not_sent(database: Database) -> None:
    reader = FakeReader(json.dumps(REPLY))
    client = sign_in(database, reader)
    job_id = send_calls(client, 2)
    assert client.post(f"/app-api/jobs/{job_id}/label").status_code == 409
    assert reader.sent == []


def test_another_workspaces_job_is_neither_read_nor_labelled(database: Database) -> None:
    reader = FakeReader(json.dumps(REPLY))
    job_id = send_calls(sign_in(database, reader, "owner"), 3)
    stranger = sign_in(database, reader, "stranger")
    assert stranger.post(f"/app-api/jobs/{job_id}/label").status_code == 404
    assert reader.sent == []


def test_an_unusable_reply_saves_nothing(database: Database) -> None:
    client = sign_in(database, FakeReader("no"))
    job_id = send_calls(client, 3)
    assert client.post(f"/app-api/jobs/{job_id}/label").status_code == 502
    assert client.get("/app-api/jobs").json()[0]["label"] is None


def test_checks_are_limited_each_day(database: Database) -> None:
    client = sign_in(database, FakeReader(json.dumps(REPLY)), labels_per_day=2)
    job_id = send_calls(client, 3)
    codes = [client.post(f"/app-api/jobs/{job_id}/label").status_code for _ in range(3)]
    assert codes == [200, 200, 429]


def test_a_server_without_a_reader_says_so(database: Database) -> None:
    client = sign_in(database, None)
    job_id = send_calls(client, 3)
    assert client.get("/app-api/label-options").json()["reader"] is None
    assert client.post(f"/app-api/jobs/{job_id}/label").status_code == 404
