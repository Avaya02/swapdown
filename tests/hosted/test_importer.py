import pytest

from swapdown.hosted.comparison import get_case, list_cases, load_comparison
from swapdown.hosted.database import Database, enter_workspace
from swapdown.hosted.importer import ImportProblem
from swapdown.hosted.jobs import get_example, list_examples, list_jobs, list_runs

from .samples import add_job, add_workspace, make_job
from .test_verdict import RULE


def test_an_imported_job_comes_back_whole(database: Database) -> None:
    workspace_id = add_workspace(database, "team")
    job_id = add_job(database, workspace_id, make_job())
    with database.workspaces.connection() as connection:
        enter_workspace(connection, workspace_id)
        (job,) = list_jobs(connection)
        page = list_examples(connection, job_id, "train", 0)
        example = get_example(connection, page.examples[0].id)
        (run,) = list_runs(connection, job_id)
    assert (job.calls, job.train_examples, job.validation_examples) == (2, 2, 1)
    assert (job.training_runs, job.exam_cases) == (1, 2)
    assert [row.preview for row in page.examples] == ["first", "second"]
    assert example.messages[-1].content == "billing"
    assert (run.before.label, run.after.label) == ("Tiny before", "Tiny after")
    assert run.session_minutes is None


def test_a_long_text_is_listed_by_its_start_and_end(database: Database) -> None:
    job = make_job()
    job.exam.cases[0].input = "Same start " * 20 + "but this end"
    workspace_id = add_workspace(database, "team")
    job_id = add_job(database, workspace_id, job)
    with database.workspaces.connection() as connection:
        enter_workspace(connection, workspace_id)
        exam_id = load_comparison(connection, job_id, RULE).exam_id
        preview = list_cases(connection, exam_id)[0].preview
    assert preview.startswith("Same start") and preview.endswith("but this end")
    assert len(preview) < 170


def test_the_comparison_averages_what_was_measured(database: Database) -> None:
    job = make_job()
    for answer in job.exam.results[2].answers:
        answer.latency_ms = answer.cost_usd = None
    workspace_id = add_workspace(database, "team")
    job_id = add_job(database, workspace_id, job)
    with database.workspaces.connection() as connection:
        enter_workspace(connection, workspace_id)
        found = load_comparison(connection, job_id, RULE)
        cases = list_cases(connection, found.exam_id)
        case = get_case(connection, cases[1].id)
    big, trained, untrained = found.results
    assert (big.mean_latency_ms, big.cost_per_thousand) == (200, 2)
    assert (trained.mean_latency_ms, trained.cost_per_thousand) == (None, None)
    assert (big.close_enough, trained.close_enough) == (None, False)
    assert (trained.before_training, untrained.before_training) == (False, True)
    assert found.verdict.choice == "not enough evidence"
    assert (case.input, case.answer_key) == ("Charged twice", "billing")
    assert [answer.label for answer in case.answers] == ["Big", "Tiny after", "Tiny before"]


def test_a_second_import_of_the_same_job_changes_nothing(database: Database) -> None:
    workspace_id = add_workspace(database, "team")
    add_job(database, workspace_id, make_job())
    with pytest.raises(ImportProblem, match="already has a job"):
        add_job(database, workspace_id, make_job())
    with database.workspaces.connection() as connection:
        enter_workspace(connection, workspace_id)
        assert [job.calls for job in list_jobs(connection)] == [2]


def test_a_broken_import_saves_nothing(database: Database) -> None:
    job = make_job()
    job.exam.results[0].answers.pop()
    workspace_id = add_workspace(database, "team")
    with pytest.raises(ImportProblem, match="1 answers to 2 cases"):
        add_job(database, workspace_id, job)
    with database.workspaces.connection() as connection:
        enter_workspace(connection, workspace_id)
        assert list_jobs(connection) == []
