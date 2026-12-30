"""Signing up, and signing in with a stand-in for Google."""

from urllib.parse import parse_qs, urlparse

import httpx
import pytest
from fastapi.testclient import TestClient

from swapdown.config import Config, HostedSettings
from swapdown.hosted.accounts import invite
from swapdown.hosted.app import create_app
from swapdown.hosted.database import Database
from swapdown.hosted.google import TOKEN_URL, GoogleLogin

from .samples import find_asha

SITE = "https://site.test"
ASHA = {"sub": "g-1", "email": "Asha@team.com", "email_verified": True, "name": "Asha Rao"}
NEW = {"email": "asha@team.com", "password": "a long password", "workspace_name": "Team"}


def make_client(database: Database, person: dict | None = None, **limits: int) -> TestClient:
    """A browser on a server whose Google always answers with this person."""

    def answer(request: httpx.Request) -> httpx.Response:
        if str(request.url) == TOKEN_URL:
            return httpx.Response(200, json={"access_token": "t"})
        return httpx.Response(200, json=person)

    http = httpx.Client(transport=httpx.MockTransport(answer))
    google = GoogleLogin("id", "secret", SITE, http) if person else None
    config = Config(models={}, hosted=HostedSettings(**limits))
    app = create_app(config, database, find_asha, google=google)
    return TestClient(app, follow_redirects=False)


def sign_in_with_google(client: TestClient) -> str:
    """Go to Google and back, and return where that ends."""
    left_for = client.get("/app-api/google").headers["location"]
    state = parse_qs(urlparse(left_for).query)["state"][0]
    back = client.get("/app-api/google/callback", params={"code": "c", "state": state})
    return back.headers["location"].removeprefix(SITE)


def test_signing_up_makes_an_empty_workspace_and_signs_in(database: Database) -> None:
    client = make_client(database)
    assert client.post("/app-api/sign-up", json=NEW).status_code == 204
    me = client.get("/app-api/me").json()
    assert (me["workspace_name"], me["has_password"]) == ("Team", True)
    assert client.get("/app-api/traces").json()["traces"] == []


@pytest.mark.parametrize(
    "wrong", [{"email": "asha"}, {"password": "short"}, {"workspace_name": "  "}]
)
def test_a_sign_up_with_a_bad_field_is_refused(database: Database, wrong: dict) -> None:
    assert make_client(database).post("/app-api/sign-up", json=NEW | wrong).status_code == 422


def test_an_email_signs_up_once_and_leaves_no_empty_workspace(database: Database) -> None:
    client = make_client(database)
    client.post("/app-api/sign-up", json=NEW)
    assert client.post("/app-api/sign-up", json=NEW).status_code == 409
    with database.accounts.connection() as connection:
        assert connection.execute("SELECT count(*) AS n FROM workspaces").fetchone()["n"] == 1


def test_sign_ups_stop_at_the_days_limit(database: Database) -> None:
    client = make_client(database, ASHA, sign_ups_per_day=1)
    assert client.post("/app-api/sign-up", json=NEW | {"email": "b@b.com"}).status_code == 204
    assert client.post("/app-api/sign-up", json=NEW).status_code == 429
    assert sign_in_with_google(client) == "/login?problem=full"


def test_an_invitation_never_lands_in_a_strangers_workspace(database: Database) -> None:
    make_client(database).post("/app-api/sign-up", json=NEW | {"email": "stranger@x.com"})
    with database.accounts.connection() as connection:
        password = invite(connection, "asha@team.com", "Team")
        rows = connection.execute("SELECT DISTINCT workspace_id FROM users").fetchall()
    assert password and len(rows) == 2


def test_google_makes_an_account_once(database: Database) -> None:
    client = make_client(database, ASHA)
    assert client.get("/app-api/sign-in-options").json() == {"google": True}
    assert sign_in_with_google(client) == "/app"
    me = client.get("/app-api/me").json()
    assert (me["email"], me["workspace_name"]) == ("asha@team.com", "Asha Rao's workspace")
    assert me["has_password"] is False
    assert sign_in_with_google(client) == "/app"
    assert client.get("/app-api/me").json() == me


def test_google_opens_an_invited_account(database: Database) -> None:
    with database.accounts.connection() as connection:
        invite(connection, "asha@team.com", "Team")
    client = make_client(database, ASHA)
    assert sign_in_with_google(client) == "/app"
    assert client.get("/app-api/me").json()["workspace_name"] == "Team"


def test_google_does_not_open_an_account_a_stranger_made(database: Database) -> None:
    make_client(database).post("/app-api/sign-up", json=NEW)
    client = make_client(database, ASHA)
    assert sign_in_with_google(client) == "/login?problem=password"
    assert client.get("/app-api/me").status_code == 401


def test_an_email_google_has_not_checked_is_refused(database: Database) -> None:
    client = make_client(database, ASHA | {"email_verified": False})
    assert sign_in_with_google(client) == "/login?problem=google"


def test_a_link_from_someone_else_signs_nobody_in(database: Database) -> None:
    client = make_client(database, ASHA)
    client.get("/app-api/google")
    back = client.get("/app-api/google/callback?code=c&state=wrong")
    assert back.headers["location"] == f"{SITE}/login?problem=google"
    assert client.get("/app-api/me").status_code == 401


def test_without_its_settings_there_is_no_google_login(database: Database) -> None:
    client = make_client(database)
    assert client.get("/app-api/sign-in-options").json() == {"google": False}
    assert client.get("/app-api/google").status_code == 404


def test_a_google_account_has_no_password_to_guess(database: Database) -> None:
    client = make_client(database, ASHA)
    sign_in_with_google(client)
    guess = {"email": "asha@team.com", "password": "None"}
    assert client.post("/app-api/login", json=guess).status_code == 401
