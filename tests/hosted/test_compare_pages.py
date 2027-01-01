"""Comparing models over HTTP: only when asked, only by people we invited, only your own calls."""

import threading
import time

import pytest
from fastapi.testclient import TestClient

from swapdown.config import Config, HostedSettings, ModelSettings
from swapdown.hosted.accounts import invite
from swapdown.hosted.app import create_app
from swapdown.hosted.compare_store import close_lost_runs
from swapdown.hosted.comparer import AskedModel, Comparer
from swapdown.hosted.database import Database
from swapdown.hosted.prices import Price
from swapdown.models.base import ModelResponse

from .samples import find_asha
from .test_app import make_key
from .test_compare import FakeModel
from .test_grade import FakeGrader


def asked(client: object, label: str, model_id: str) -> AskedModel:
    prices = {"input_usd_per_million": 1, "output_usd_per_million": 1}
    return AskedModel(
        client, ModelSettings(provider="gemini", model_id=model_id, label=label, **prices)
    )


def make_comparer(*candidates: FakeModel, grader: object = None) -> Comparer:
    return Comparer(
        candidates=[asked(model, model.name.title(), f"acme/{model.name}") for model in candidates],
        grader=asked(grader or FakeGrader(), "Judge by Acme", "judge"),
        read_prices=lambda: {"big": Price(prompt=1e-6, completion=1e-6)},
    )


def sign_in(
    database: Database, comparer: Comparer | None, name: str = "team", **limits: float
) -> TestClient:
    """A browser signed in as you@<name>, on a server with these models."""
    with database.accounts.connection() as connection:
        password = invite(connection, f"you@{name}", name)
    hosted = HostedSettings(**{"compare_min_calls": 3, "compare_samples": 4} | limits)
    config = Config(models={}, hosted=hosted)
    client = TestClient(create_app(config, database, find_asha, comparer=comparer))
    body = {"email": f"you@{name}", "password": password}
    assert client.post("/app-api/login", json=body).status_code == 204
    return client


def send_calls(client: TestClient, count: int, **fields: object) -> str:
    """Send different calls of one job, and return the job's id."""
    headers = make_key(client)
    for number in range(count):
        messages = [
            {"role": "system", "content": "Sort the ticket."},
            {"role": "user", "content": f"Ticket {number}"},
        ]
        call = {"step": "Sort", "model": "big", "messages": messages, "output": "billing"}
        assert client.post("/v1/calls", json=call | fields, headers=headers).status_code == 200
    return client.get("/app-api/jobs").json()[0]["id"]


def wait_for_end(client: TestClient, job_id: str) -> dict:
    for _ in range(200):
        run = client.get(f"/app-api/jobs/{job_id}/compare").json()["newest_run"]
        if run["state"] != "running":
            return run
        time.sleep(0.02)
    raise AssertionError("The comparison did not end.")


def test_a_job_is_compared_only_when_asked_and_its_answer_is_kept(database: Database) -> None:
    tiny, poor = FakeModel("billing"), FakeModel("sales")
    client = sign_in(database, make_comparer(tiny, poor))
    job_id = send_calls(client, 6)
    options = client.get(f"/app-api/jobs/{job_id}/compare").json()
    assert (options["todays_model"], options["usable_calls"], options["questions"]) == ("big", 6, 4)
    assert (options["candidates"], options["grader"]) == (["Billing", "Sales"], "Judge by Acme")
    assert options["estimate_usd"] > 0 and options["newest_run"] is None
    assert tiny.sent == []
    started = client.post(f"/app-api/jobs/{job_id}/compare")
    assert started.status_code == 202
    run = wait_for_end(client, job_id)
    assert (run["state"], run["answered"], run["questions"]) == ("done", 4, 4)
    assert run["cost_usd"] == pytest.approx(4 * 0.004)
    assert len(tiny.sent) == 4 and tiny.sent[0][0] == "Sort the ticket."

    found = client.get(f"/app-api/jobs/{job_id}/comparison").json()
    assert (found["cases"], found["graded_by"]) == (4, "Judge by Acme")
    assert {row["label"]: row["score"] for row in found["results"]} == {
        "big": 1,
        "Billing": 1,
        "Sales": 0,
    }
    todays = next(row for row in found["results"] if row["kind"] == "current")
    assert todays["cost_is_estimated"] and todays["cost_per_thousand"] > 0
    case = client.get(f"/app-api/exams/{found['exam_id']}/cases").json()[0]
    answers = client.get(f"/app-api/cases/{case['id']}").json()["answers"]
    assert {answer["label"]: answer["is_right"] for answer in answers}["Sales"] is False


def test_only_one_question_calls_to_todays_model_are_asked_again(database: Database) -> None:
    client = sign_in(database, make_comparer(FakeModel("billing")))
    send_calls(client, 2)
    send_calls(client, 2)  # the same questions again
    send_calls(client, 1, model="other", messages=[{"role": "user", "content": "Another model's"}])
    send_calls(client, 1, messages=[], input="No instructions")
    send_calls(client, 1, tools=[{"function": {"name": "find_order"}}])
    picture = [{"type": "image_url", "image_url": {"url": "x"}}]
    send_calls(client, 1, messages=[{"role": "user", "content": picture}])
    chat = [
        {"role": "user", "content": "Hi"},
        {"role": "assistant", "content": "Hello"},
        {"role": "user", "content": "Bye"},
    ]
    job_id = send_calls(client, 1, messages=chat)
    options = client.get(f"/app-api/jobs/{job_id}/compare").json()
    assert (options["todays_model"], options["usable_calls"]) == ("big", 2)
    assert client.post(f"/app-api/jobs/{job_id}/compare").status_code == 409


def test_todays_model_is_not_compared_with_itself(database: Database) -> None:
    client = sign_in(database, make_comparer(FakeModel("billing"), FakeModel("tiny-1.5")))
    job_id = send_calls(client, 3, model="tiny-1-5-20260101")
    assert client.get(f"/app-api/jobs/{job_id}/compare").json()["candidates"] == ["Billing"]


def test_a_stranger_who_signed_up_cannot_compare(database: Database) -> None:
    client = sign_in(database, make_comparer(FakeModel("billing")))
    job_id = send_calls(client, 3)
    with database.accounts.connection() as connection:
        connection.execute("UPDATE workspaces SET is_invited = false")
    assert client.get(f"/app-api/jobs/{job_id}/compare").json()["is_open"] is False
    assert client.post(f"/app-api/jobs/{job_id}/compare").status_code == 404


def test_another_workspaces_job_is_neither_shown_nor_compared(database: Database) -> None:
    model = FakeModel("billing")
    job_id = send_calls(sign_in(database, make_comparer(model), "owner"), 3)
    stranger = sign_in(database, make_comparer(model), "stranger")
    assert stranger.get(f"/app-api/jobs/{job_id}/compare").json()["usable_calls"] == 0
    assert stranger.post(f"/app-api/jobs/{job_id}/compare").status_code == 409
    body = {"calls_per_month": 5}
    assert stranger.post(f"/app-api/jobs/{job_id}/volume", json=body).status_code == 404
    assert model.sent == []


def test_a_server_without_keys_says_so(database: Database) -> None:
    client = sign_in(database, None)
    job_id = send_calls(client, 3)
    assert client.get(f"/app-api/jobs/{job_id}/compare").json()["is_open"] is False
    assert client.post(f"/app-api/jobs/{job_id}/compare").status_code == 404


def test_one_that_would_cost_too_much_does_not_start(database: Database) -> None:
    client = sign_in(database, make_comparer(FakeModel("billing")), compare_max_usd=0.0001)
    job_id = send_calls(client, 3)
    assert client.post(f"/app-api/jobs/{job_id}/compare").status_code == 409
    assert client.get(f"/app-api/jobs/{job_id}/compare").json()["newest_run"] is None


class SlowModel(FakeModel):
    """Waits for the test before it answers."""

    def __init__(self) -> None:
        super().__init__("billing")
        self.may_answer = threading.Event()

    def complete(self, system_prompt: str, user_prompt: str) -> ModelResponse:
        self.may_answer.wait(5)
        return super().complete(system_prompt, user_prompt)


def test_one_at_a_time_and_a_few_a_day(database: Database) -> None:
    slow = SlowModel()
    client = sign_in(database, make_comparer(slow), compares_per_day=2)
    job_id = send_calls(client, 3)
    address = f"/app-api/jobs/{job_id}/compare"
    assert client.post(address).status_code == 202
    assert client.post(address).status_code == 409
    slow.may_answer.set()
    wait_for_end(client, job_id)
    assert client.post(address).status_code == 202
    wait_for_end(client, job_id)
    assert client.post(address).status_code == 429


def test_one_that_goes_wrong_says_so_and_saves_no_exam(database: Database) -> None:
    class Broken:
        name = "broken"

        def complete(self, system_prompt: str, user_prompt: str) -> ModelResponse:
            raise ZeroDivisionError

    client = sign_in(database, make_comparer(FakeModel("billing"), grader=Broken()))
    job_id = send_calls(client, 3)
    client.post(f"/app-api/jobs/{job_id}/compare")
    run = wait_for_end(client, job_id)
    assert run["state"] == "failed" and "our side" in run["problem"]
    assert client.get(f"/app-api/jobs/{job_id}/comparison").status_code == 404


def test_a_restart_ends_the_ones_it_cut_off(database: Database) -> None:
    client = sign_in(database, make_comparer(FakeModel("billing")))
    job_id = send_calls(client, 3)
    with database.accounts.connection() as connection:
        connection.execute(
            "INSERT INTO comparisons (workspace_id, job_id, questions) "
            "SELECT workspace_id, id, 3 FROM jobs"
        )
    close_lost_runs(database)
    assert wait_for_end(client, job_id)["state"] == "failed"
    assert client.post(f"/app-api/jobs/{job_id}/compare").status_code == 202
    wait_for_end(client, job_id)


def test_a_name_in_an_answer_is_not_saved(database: Database) -> None:
    client = sign_in(database, make_comparer(FakeModel("Ask Asha Rao at asha@team.com")))
    job_id = send_calls(client, 3)
    client.post(f"/app-api/jobs/{job_id}/compare")
    wait_for_end(client, job_id)
    exam_id = client.get(f"/app-api/jobs/{job_id}/comparison").json()["exam_id"]
    case = client.get(f"/app-api/exams/{exam_id}/cases").json()[0]
    answers = client.get(f"/app-api/cases/{case['id']}").json()["answers"]
    saved = [(answer["output"], answer["why"]) for answer in answers]
    assert ("Ask [name] at [email]", "It says Ask [name] at [email].") in saved


def test_deleting_calls_deletes_their_questions_but_keeps_the_scores(database: Database) -> None:
    client = sign_in(database, make_comparer(FakeModel("billing")))
    job_id = send_calls(client, 3)
    client.post(f"/app-api/jobs/{job_id}/compare")
    wait_for_end(client, job_id)
    before = client.get(f"/app-api/jobs/{job_id}/comparison").json()
    assert client.delete("/app-api/calls").json() == {"deleted": 3}
    assert client.get(f"/app-api/exams/{before['exam_id']}/cases").json() == []
    assert client.get(f"/app-api/jobs/{job_id}/comparison").json() == before
    assert client.get("/app-api/jobs").json()[0]["exam_cases"] == 3
    with database.accounts.connection() as connection:
        for table in ("exam_cases", "exam_answers"):
            assert connection.execute(f"SELECT 1 FROM {table}").fetchone() is None


def test_how_often_a_job_runs_is_remembered(database: Database) -> None:
    client = sign_in(database, make_comparer(FakeModel("billing")))
    job_id = send_calls(client, 3)
    address = f"/app-api/jobs/{job_id}/volume"
    assert client.post(address, json={"calls_per_month": 0}).status_code == 422
    assert client.post(address, json={"calls_per_month": 5000}).status_code == 204
    client.post(f"/app-api/jobs/{job_id}/compare")
    wait_for_end(client, job_id)
    found = client.get(f"/app-api/jobs/{job_id}/comparison").json()
    assert found["calls_per_month"] == 5000
