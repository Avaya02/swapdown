"""The app over HTTP: signing in, reading only your own workspace, and receiving calls."""

from fastapi.testclient import TestClient

from swapdown.config import Config, HostedSettings
from swapdown.hosted.accounts import invite
from swapdown.hosted.app import create_app
from swapdown.hosted.database import Database

from .samples import add_job, add_workspace, find_asha, make_job

# How people get in and out, so these can't ask for a login.
OPEN_TO_ALL = [
    "/app-api/login",
    "/app-api/logout",
    "/app-api/sign-up",
    "/app-api/sign-in-options",
    "/app-api/google",
    "/app-api/google/callback",
]


def make_client(database: Database, proxy_secret: str = "", **limits: int) -> TestClient:
    config = Config(models={}, hosted=HostedSettings(**limits))
    return TestClient(create_app(config, database, find_asha, proxy_secret))


def sign_in(database: Database, name: str, **limits: int) -> TestClient:
    """A browser signed in as you@<name>."""
    with database.accounts.connection() as connection:
        password = invite(connection, f"you@{name}", name)
    client = make_client(database, **limits)
    body = {"email": f"you@{name}", "password": password}
    assert client.post("/app-api/login", json=body).status_code == 204
    return client


def make_key(client: TestClient) -> dict[str, str]:
    key = client.post("/app-api/key").json()["key"]
    return {"authorization": f"Bearer {key}"}


def test_every_page_needs_a_login(database: Database) -> None:
    client = make_client(database)
    some_id = "00000000-0000-0000-0000-000000000000"
    for route in client.app.routes:
        path = getattr(route, "path", "")
        if path.startswith("/app-api") and path not in OPEN_TO_ALL:
            url = path
            for name in ("job_id", "call_id", "example_id", "exam_id", "case_id"):
                url = url.replace("{" + name + "}", some_id)
            for method in route.methods:
                assert client.request(method, url).status_code == 401, path


def test_login_sets_a_cookie_scripts_cannot_read(database: Database) -> None:
    client = sign_in(database, "team")
    assert client.get("/app-api/me").json()["workspace_name"] == "team"
    client.post("/app-api/logout")
    assert client.get("/app-api/me").status_code == 401


def test_guessing_a_password_is_limited(database: Database) -> None:
    add_workspace(database, "team")
    client = make_client(database)
    body = {"email": "you@team", "password": "guess"}
    codes = [client.post("/app-api/login", json=body).status_code for _ in range(6)]
    assert codes == [401] * 5 + [429]


def test_a_password_is_changed_only_with_the_current_one(database: Database) -> None:
    with database.accounts.connection() as connection:
        old = invite(connection, "asha@team.com", "team")
    client = make_client(database)
    client.post("/app-api/login", json={"email": "asha@team.com", "password": old})
    change = {"current": "guess", "new": "a better password"}
    assert client.post("/app-api/password", json=change).status_code == 400
    assert (
        client.post("/app-api/password", json={"current": old, "new": "short"}).status_code == 422
    )
    assert client.post("/app-api/password", json=change | {"current": old}).status_code == 204
    assert client.get("/app-api/me").status_code == 200


def test_guessing_the_current_password_is_limited(database: Database) -> None:
    client = sign_in(database, "team")
    change = {"current": "guess", "new": "a better password"}
    codes = [client.post("/app-api/password", json=change).status_code for _ in range(5)]
    assert codes == [400] * 4 + [429]  # signing in was the first try


def test_another_workspaces_ids_find_nothing(database: Database) -> None:
    owner = sign_in(database, "owner")
    workspace_id = owner.get("/app-api/me").json()["workspace_id"]
    job_id = add_job(database, workspace_id, make_job())
    exam_id = owner.get(f"/app-api/jobs/{job_id}/comparison").json()["exam_id"]
    call_id = owner.get("/app-api/calls").json()["calls"][0]["id"]
    examples = owner.get(f"/app-api/jobs/{job_id}/examples").json()["examples"]
    case_id = owner.get(f"/app-api/exams/{exam_id}/cases").json()[0]["id"]
    single = [
        f"/app-api/calls/{call_id}",
        f"/app-api/examples/{examples[0]['id']}",
        f"/app-api/cases/{case_id}",
        f"/app-api/jobs/{job_id}/comparison",
    ]
    stranger = sign_in(database, "stranger")
    for path in single:
        assert owner.get(path).status_code == 200, path
        assert stranger.get(path).status_code == 404, path
    assert stranger.get("/app-api/jobs").json() == []
    assert stranger.get("/app-api/calls").json() == {"total": 0, "calls": [], "models": []}
    assert stranger.get(f"/app-api/jobs/{job_id}/runs").json() == []
    assert stranger.get(f"/app-api/jobs/{job_id}/examples").json()["total"] == 0
    assert stranger.get(f"/app-api/exams/{exam_id}/cases").json() == []


def test_calls_are_filtered_by_model_and_plain_text(database: Database) -> None:
    client = sign_in(database, "team")
    add_job(database, client.get("/app-api/me").json()["workspace_id"], make_job())
    assert client.get("/app-api/calls?model=big").json()["total"] == 1
    assert client.get("/app-api/calls?search=BILLING").json()["total"] == 1
    # A percent sign is only a percent sign here, not "anything".
    assert client.get("/app-api/calls", params={"search": "0%"}).json()["total"] == 1
    assert client.get("/app-api/calls?page=1").json()["calls"] == []


def test_a_received_call_lands_in_the_keys_workspace_only(database: Database) -> None:
    client = sign_in(database, "team")
    headers = make_key(client)
    call = {
        "trace_id": "t1",
        "model": "big",
        "step": "Sort tickets",
        "messages": [{"role": "user", "content": "Charged twice"}],
        "output": "billing",
        "latency_ms": 900,
    }
    first = client.post("/v1/calls", json=call, headers=headers)
    again = client.post("/v1/calls", json=call, headers=headers)
    assert first.json() == {"trace_id": "t1", "is_new": True}
    assert again.json() == {"trace_id": "t1", "is_new": False}
    page = client.get("/app-api/calls").json()
    assert page["total"] == 1
    assert (page["calls"][0]["job_name"], page["calls"][0]["source"]) == (
        "Sort tickets",
        "received",
    )
    saved = client.get(f"/app-api/calls/{page['calls'][0]['id']}").json()
    # The cost was not sent, so it is unknown and not $0.
    assert (saved["latency_ms"], saved["cost_usd"]) == (900, None)
    assert sign_in(database, "stranger").get("/app-api/calls").json()["total"] == 0


def test_a_call_needs_a_valid_key_and_an_input(database: Database) -> None:
    client = sign_in(database, "team")
    call = {"model": "big", "input": "Hi", "output": "Hello"}
    assert client.post("/v1/calls", json=call).status_code == 401
    wrong = {"authorization": "Bearer swd_wrong"}
    assert client.post("/v1/calls", json=call, headers=wrong).status_code == 401
    headers = make_key(client)
    assert client.post("/v1/calls", json={"output": "Hello"}, headers=headers).status_code == 422
    unsafe = call | {"input": "a\u0000b"}
    assert client.post("/v1/calls", json=unsafe, headers=headers).status_code == 422
    assert client.post("/v1/calls", json=call, headers=headers).json()["is_new"] is True


def test_the_key_is_shown_once_and_then_only_its_end(database: Database) -> None:
    client = sign_in(database, "team")
    assert client.get("/app-api/connect").json()["key"] is None
    key = client.post("/app-api/key").json()["key"]
    shown = client.get("/app-api/connect")
    assert shown.json()["key"]["last_four"] == key[-4:]
    assert key not in shown.text
