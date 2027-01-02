"""The one free comparison of an account nobody invited, and what stops it costing us more."""

from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace

from fastapi.testclient import TestClient

from swapdown.hosted.comparer import Comparer
from swapdown.hosted.database import Database
from swapdown.hosted.free_compare import ALL_TAKEN, TOO_LONG, USED

from .test_compare import FakeModel
from .test_compare_pages import SlowModel, make_comparer, send_calls, sign_in, wait_for_end
from .test_grade import FakeGrader


def make_free_comparer(model: FakeModel, grader: object = None) -> Comparer:
    """Two candidates, of which a free comparison asks only the first."""
    comparer = make_comparer(model, FakeModel("dear"), grader=grader)
    first, second = comparer.candidates
    return replace(comparer, candidates=[replace(first, is_free=True), second])


def sign_up(
    database: Database, comparer: Comparer, name: str = "stranger", **limits: float
) -> tuple[TestClient, str]:
    """A browser signed in to an account nobody invited, and the address that compares its job."""
    client = sign_in(database, comparer, name, **limits)
    with database.accounts.connection() as connection:
        connection.execute("UPDATE workspaces SET is_invited = false WHERE name = %s", [name])
    return client, f"/app-api/jobs/{send_calls(client, 3)}/compare"


def job_of(address: str) -> str:
    return address.split("/")[3]


def test_a_new_account_gets_one_with_the_free_models_only(database: Database) -> None:
    client, address = sign_up(database, make_free_comparer(FakeModel("billing")))
    options = client.get(address).json()
    assert (options["is_open"], options["is_free"], options["free_problem"]) == (True, True, "")
    assert options["candidates"] == ["Billing"]
    assert client.post(address).status_code == 202
    assert wait_for_end(client, job_of(address))["state"] == "done"
    found = client.get(f"/app-api/jobs/{job_of(address)}/comparison").json()
    assert {row["label"] for row in found["results"]} == {"big", "Billing"}

    assert client.get(address).json()["free_problem"] == USED
    again = client.post(address)
    assert (again.status_code, again.json()["detail"]) == (429, USED)


def test_an_invited_team_gets_every_model_and_no_free_limits(database: Database) -> None:
    comparer = make_free_comparer(FakeModel("billing"))
    client = sign_in(database, comparer, free_compares_per_day=0)
    address = f"/app-api/jobs/{send_calls(client, 3)}/compare"
    for _ in range(2):
        options = client.get(address).json()
        assert (options["is_free"], options["free_problem"]) == (False, "")
        assert options["candidates"] == ["Billing", "Dear"]
        assert client.post(address).status_code == 202
        wait_for_end(client, job_of(address))


def test_everyone_together_gets_a_few_a_day(database: Database) -> None:
    comparer = make_free_comparer(FakeModel("billing"))
    client, address = sign_up(database, comparer, "first", free_compares_per_day=1)
    assert client.post(address).status_code == 202
    wait_for_end(client, job_of(address))
    late, late_address = sign_up(database, comparer, "second", free_compares_per_day=1)
    assert late.get(late_address).json()["free_problem"] == ALL_TAKEN
    assert late.post(late_address).status_code == 429
    with database.accounts.connection() as connection:
        connection.execute("UPDATE comparisons SET started_at = now() - interval '25 hours'")
    assert late.post(late_address).status_code == 202
    wait_for_end(late, job_of(late_address))


def test_two_at_once_cannot_both_take_the_last_one(database: Database) -> None:
    slow = SlowModel()
    people = []
    for name in ("one", "two", "three", "four"):
        people.append(sign_up(database, make_free_comparer(slow), name, free_compares_per_day=1))
    with ThreadPoolExecutor() as pool:
        replies = list(pool.map(lambda person: person[0].post(person[1]).status_code, people))
    slow.may_answer.set()
    assert sorted(replies) == [202, 429, 429, 429]
    client, address = people[replies.index(202)]
    wait_for_end(client, job_of(address))


def test_invited_teams_do_not_use_up_the_free_ones(database: Database) -> None:
    comparer = make_free_comparer(FakeModel("billing"))
    team = sign_in(database, comparer)
    job_id = send_calls(team, 3)
    team.post(f"/app-api/jobs/{job_id}/compare")
    wait_for_end(team, job_id)
    client, address = sign_up(database, comparer, free_compares_per_day=1)
    assert client.get(address).json()["free_problem"] == ""


def test_calls_that_are_too_long_are_refused_before_anything_is_sent(database: Database) -> None:
    model = FakeModel("billing")
    client, address = sign_up(database, make_free_comparer(model), free_compare_max_usd=0.000001)
    assert client.get(address).json()["free_problem"] == TOO_LONG
    assert client.post(address).status_code == 429
    assert model.sent == []


def test_it_stops_when_the_answers_cost_more_than_expected(database: Database) -> None:
    # Each made-up answer costs $0.001, far more than the estimate from its length.
    comparer = make_free_comparer(FakeModel("billing"))
    client, address = sign_up(database, comparer, free_compare_max_usd=0.0015)
    client.post(address)
    run = wait_for_end(client, job_of(address))
    assert run["state"] == "failed" and "stopped" in run["problem"]


def test_one_that_failed_can_be_tried_again_but_counts_for_the_day(database: Database) -> None:
    class Broken(FakeGrader):
        def complete(self, system_prompt: str, user_prompt: str) -> None:
            raise ZeroDivisionError

    comparer = make_free_comparer(FakeModel("billing"), grader=Broken())
    client, address = sign_up(database, comparer, free_compares_per_day=2)
    for _ in range(2):
        assert client.post(address).status_code == 202
        assert wait_for_end(client, job_of(address))["state"] == "failed"
    assert client.get(address).json()["free_problem"] == ALL_TAKEN


def test_deleting_every_call_does_not_give_another_one(database: Database) -> None:
    client, address = sign_up(database, make_free_comparer(FakeModel("billing")))
    client.post(address)
    wait_for_end(client, job_of(address))
    client.delete("/app-api/calls")
    new_address = f"/app-api/jobs/{send_calls(client, 3)}/compare"
    assert client.get(new_address).json()["free_problem"] == USED


def test_zero_a_day_closes_them(database: Database) -> None:
    comparer = make_free_comparer(FakeModel("billing"))
    client, address = sign_up(database, comparer, free_compares_per_day=0)
    assert client.post(address).status_code == 429
