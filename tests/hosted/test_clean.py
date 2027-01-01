"""No personal detail reaches the database, whichever door it came through."""

from swapdown.calls import LogRow
from swapdown.hosted.calls import read_log_row
from swapdown.hosted.clean import clean, clean_call
from swapdown.hosted.database import Database
from swapdown.hosted.schemas import NewCall

from .samples import add_job, find_asha, make_example, make_job
from .test_app import make_key, sign_in

DETAILS = ["asha@example.com", "9876543210", "hunter2", "ABCDE1234F", "Asha Rao"]
TEXT = "Asha Rao, asha@example.com, 9876543210, password: hunter2, PAN ABCDE1234F"


def everything_saved(database: Database) -> str:
    """Every row of every table a customer's text can reach."""
    tables = ["calls", "jobs", "training_examples", "exam_cases", "exam_answers", "exams"]
    with database.accounts.connection() as connection:
        rows = [connection.execute(f"SELECT * FROM {table}").fetchall() for table in tables]
    return str(rows)


def test_a_received_call_is_cleaned_in_every_field(database: Database) -> None:
    client = sign_in(database, "team")
    call = {
        "trace_id": "asha@example.com",
        "step": f"Sort {TEXT}",
        "model": "model-of-asha@example.com",
        "messages": [{"role": "user", "content": TEXT}],
        "output": {"contact": TEXT},
        "metadata": {TEXT: TEXT, "password": "hunter2"},
    }
    reply = client.post("/v1/calls", json=call, headers=make_key(client))
    assert reply.status_code == 200
    saved = everything_saved(database)
    assert not [detail for detail in DETAILS if detail in saved]
    assert "[email]" in saved and "[name]" in saved


def test_a_name_with_accents_inside_a_json_answer_can_be_found() -> None:
    row = LogRow.model_validate({"input": "Who?", "output": {"who": "José Núñez"}})
    seen = set()
    clean_call(read_log_row(row), lambda text: seen.add(text) or set())
    assert '{"who": "José Núñez"}' in seen


def test_an_imported_job_is_cleaned_too(database: Database) -> None:
    workspace_id = sign_in(database, "team").get("/app-api/me").json()["workspace_id"]
    job = make_job()
    job.calls[0].input = job.exam.cases[0].input = job.exam.results[0].answers[0].output = TEXT
    job.exam.cases[0].answer_key = {"who": [TEXT]}
    job.train[0] = make_example(TEXT)
    add_job(database, workspace_id, job)
    saved = everything_saved(database)
    assert not [detail for detail in DETAILS if detail in saved]
    assert saved.count("[name]") >= 5


def test_a_name_found_in_one_text_is_removed_from_all() -> None:
    call = NewCall(model="m", input="From Asha Rao", output="{'who':'Asha Rao'}")
    cleaned = clean(call, lambda text: {"Asha Rao"} if text.startswith("From") else set())
    assert (cleaned.input, cleaned.output) == ("From [name]", "{'who':'[name]'}")


def test_an_ordinary_call_is_saved_as_it_came() -> None:
    call = NewCall(trace_id="run-1", model="big", input="Is the Brooks Ghost 17 good?", output="8")
    assert clean_call(call, find_asha) == call


def test_an_id_with_a_personal_detail_becomes_a_new_one() -> None:
    call = NewCall(trace_id="9876543210", model="m", input="a", output="b")
    ids = {clean_call(call, find_asha).trace_id for _ in range(2)}
    assert len(ids) == 2 and "9876543210" not in ids


def test_a_run_id_with_a_personal_detail_is_not_kept() -> None:
    call = NewCall(run_id="chat of asha@example.com", model="m", input="a", output="b")
    assert clean_call(call, find_asha).run_id is None


def test_a_random_id_whose_digits_look_like_a_phone_number_is_kept() -> None:
    random_id = "4d234f49-2071-4456-8832-46816b40887b"
    call = NewCall(trace_id=random_id, run_id=random_id, model="m", input="a", output="b")
    cleaned = clean_call(call, find_asha)
    assert (cleaned.trace_id, cleaned.run_id) == (random_id, random_id)
