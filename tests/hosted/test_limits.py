"""What a sender or a visitor may not do: send too much, guess too often, or skip our website."""

import pytest
from fastapi.testclient import TestClient

from swapdown.hosted.accounts import invite
from swapdown.hosted.database import Database
from swapdown.hosted.state import SECRET_HEADER, VISITOR_HEADER

from .test_app import make_client, make_key, sign_in

CALL = {"model": "big", "input": "Hi", "output": "Hello"}
GUESS = {"email": "you@team", "password": "guess"}


def send(client: TestClient, headers: dict[str, str], **fields: object) -> int:
    return client.post("/v1/calls", json=CALL | fields, headers=headers).status_code


def test_a_large_call_is_refused_and_one_at_the_limit_is_not(database: Database) -> None:
    client = sign_in(database, "team", max_call_kb=10)
    headers = make_key(client)
    assert send(client, headers, input="a " * 4_900) == 200
    assert send(client, headers, input="a " * 5_000) == 413


def test_the_size_is_counted_even_when_the_sender_does_not_say_it(database: Database) -> None:
    client = sign_in(database, "team", max_call_kb=10)
    pieces = (b"a" * 1000 for _ in range(20))
    headers = make_key(client) | {"content-type": "application/json"}
    assert client.post("/v1/calls", content=pieces, headers=headers).status_code == 413


@pytest.mark.parametrize("limit", ["calls_per_minute", "calls_per_day"])
def test_a_key_may_send_only_so_many_calls(database: Database, limit: str) -> None:
    client = sign_in(database, "team", **{limit: 2})
    headers = make_key(client)
    assert [send(client, headers) for _ in range(3)] == [200, 200, 429]


def test_a_key_may_send_only_so_much_a_day(database: Database) -> None:
    client = sign_in(database, "team", megabytes_per_day=1, max_call_kb=700)
    headers = make_key(client)
    codes = [send(client, headers, input="a" * 600_000) for _ in range(3)]
    assert codes == [200, 200, 429]


def test_long_names_are_refused(database: Database) -> None:
    client = sign_in(database, "team")
    assert send(client, make_key(client), step="a" * 201) == 422


def test_a_busy_server_asks_the_sender_to_come_back(database: Database) -> None:
    client = sign_in(database, "team")
    headers = make_key(client)
    room = client.app.state.hosted.room
    while room.acquire(blocking=False):
        pass
    assert send(client, headers) == 503
    room.release()
    assert send(client, headers) == 200


def test_one_visitor_may_try_only_so_many_logins(database: Database) -> None:
    client = make_client(database, "secret", logins_per_visitor=2)

    def guess(email: str, address: str) -> int:
        headers = {SECRET_HEADER: "secret", VISITOR_HEADER: address}
        body = GUESS | {"email": email}
        return client.post("/app-api/login", json=body, headers=headers).status_code

    # Another email each time, so only the visitor's own limit can stop them.
    assert [guess(f"{n}@team", "192.0.2.1") for n in range(3)] == [401, 401, 429]
    assert guess("4@team", "192.0.2.2") == 401
    # Addresses in one IPv6 block are one visitor.
    codes = [guess(f"{n}@home", f"2001:db8::{n}") for n in range(1, 4)]
    assert codes == [401, 401, 429]


def test_the_public_server_answers_only_our_website(database: Database) -> None:
    client = make_client(database, "secret")
    assert client.get("/app-api/me").status_code == 403
    assert client.get("/app-api/me", headers={SECRET_HEADER: "wrong"}).status_code == 403
    assert client.get("/app-api/me", headers={SECRET_HEADER: "secret"}).status_code == 401
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/docs").status_code == client.get("/openapi.json").status_code == 404


def test_another_site_cannot_change_anything(database: Database) -> None:
    client = sign_in(database, "team")
    elsewhere = {"sec-fetch-site": "same-site"}
    assert client.post("/app-api/key", headers=elsewhere).status_code == 403
    assert client.delete("/app-api/calls", headers=elsewhere).status_code == 403
    assert client.post("/app-api/key", headers={"sec-fetch-site": "same-origin"}).is_success


def test_the_cookie_is_secure_on_the_public_server_only(database: Database) -> None:
    with database.accounts.connection() as connection:
        body = {"email": "you@team", "password": invite(connection, "you@team", "team")}
    public = make_client(database, "secret")
    reply = public.post("/app-api/login", json=body, headers={SECRET_HEADER: "secret"})
    assert "Secure" in reply.headers["set-cookie"] and "HttpOnly" in reply.headers["set-cookie"]
    assert reply.headers["cache-control"] == "private, no-store"
    local = make_client(database).post("/app-api/login", json=body)
    assert "Secure" not in local.headers["set-cookie"]
