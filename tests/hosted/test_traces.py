"""The calls of one agent run are one trace, listed once and shown in order."""

from swapdown.hosted.database import Database

from .samples import add_job, make_job
from .test_app import make_key, sign_in

QUESTION = {"role": "user", "content": "Where is order 7?"}
ASK_TOOL = {
    "role": "assistant",
    "tool_calls": [{"function": {"name": "find_order", "arguments": '{"id": 7}'}}],
}


def send(client, **fields: object) -> None:
    call = {"model": "big", "input": "Hi", "output": "Hello"} | fields
    client.headers.pop("authorization", None)
    assert client.post("/v1/calls", json=call, headers=client.key).status_code == 200


def team_with_key(database: Database):
    client = sign_in(database, "team")
    client.key = make_key(client)
    return client


def send_run(client) -> None:
    """Two calls of one run. The second arrives first, as it may on a real network."""
    late = [QUESTION, ASK_TOOL, {"role": "tool", "content": "On its way"}]
    send(
        client,
        run_id="run-1",
        step="Answer",
        model="small",
        messages=late,
        output="It is on its way.",
        created_at="2026-01-01T00:00:02Z",
        latency_ms=300,
    )
    send(
        client,
        run_id="run-1",
        step="Look up",
        messages=[QUESTION],
        output=ASK_TOOL,
        created_at="2026-01-01T00:00:01Z",
        latency_ms=200,
        cost_usd=0.5,
    )


def test_the_calls_of_a_run_are_one_trace(database: Database) -> None:
    client = team_with_key(database)
    send_run(client)
    send(client)
    page = client.get("/app-api/traces").json()
    assert (page["totals"]["traces"], page["totals"]["calls"]) == (2, 3)
    run = page["traces"][1]
    assert (run["calls"], run["models"]) == (2, ["big", "small"])
    assert (run["jobs"], run["preview"]) == (["Answer", "Look up"], "Where is order 7?")
    calls = client.get(f"/app-api/traces/{run['id']}").json()["calls"]
    assert [call["job_name"] for call in calls] == ["Look up", "Answer"]
    assert "find_order" in calls[0]["output"]
    # Opening it by its second call finds the same trace.
    assert client.get(f"/app-api/traces/{calls[1]['id']}").json()["calls"] == calls


def test_a_sum_is_unknown_when_a_call_was_not_measured(database: Database) -> None:
    client = team_with_key(database)
    send_run(client)
    page = client.get("/app-api/traces").json()
    assert (page["traces"][0]["latency_ms"], page["traces"][0]["cost_usd"]) == (500, None)
    totals = page["totals"]
    assert (totals["mean_latency_ms"], totals["timed_calls"]) == (250, 2)
    assert (totals["cost_usd"], totals["priced_calls"]) == (0.5, 1)


def test_a_trace_matches_when_any_of_its_calls_does(database: Database) -> None:
    client = team_with_key(database)
    send_run(client)
    send(client)
    for filters in ({"model": "small"}, {"search": "ON ITS WAY"}):
        page = client.get("/app-api/traces", params=filters).json()
        assert [trace["calls"] for trace in page["traces"]] == [2], filters
    [answer] = [job for job in client.get("/app-api/jobs").json() if job["name"] == "Answer"]
    page = client.get(f"/app-api/traces?job_id={answer['id']}").json()
    assert page["totals"]["traces"] == 1


def test_traces_are_searched_as_plain_text_and_paged(database: Database) -> None:
    client = sign_in(database, "team")
    add_job(database, client.get("/app-api/me").json()["workspace_id"], make_job())
    # A percent sign is only a percent sign here, not "anything".
    page = client.get("/app-api/traces", params={"search": "0%"}).json()
    assert page["totals"]["traces"] == 1
    assert client.get("/app-api/traces?page=1").json()["traces"] == []


def test_a_text_that_only_looks_like_messages_is_listed_as_it_is(database: Database) -> None:
    client = team_with_key(database)
    broken = '[{"role": "user", "content": '
    send(client, input=broken)
    assert client.get("/app-api/traces").json()["traces"][0]["preview"] == broken


def test_deleting_a_trace_deletes_the_whole_run(database: Database) -> None:
    client = team_with_key(database)
    send_run(client)
    send(client)
    run = client.get("/app-api/traces").json()["traces"][1]
    assert client.delete(f"/app-api/traces/{run['id']}").json() == {"deleted": 2}
    assert client.get("/app-api/traces").json()["totals"]["calls"] == 1


def test_the_connect_page_learns_that_a_call_arrived(database: Database) -> None:
    client = team_with_key(database)
    add_job(database, client.get("/app-api/me").json()["workspace_id"], make_job())
    # Imported calls are not a sign that the customer's app is connected.
    assert client.get("/app-api/connect").json()["last_call_at"] is None
    send(client)
    assert client.get("/app-api/connect").json()["last_call_at"] is not None
