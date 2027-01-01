"""A workspace's jobs, their training examples and their training runs."""

from uuid import UUID

from psycopg import Connection
from psycopg.rows import DictRow

from swapdown.hosted.exam_schemas import Kind, RunDetail, Score
from swapdown.hosted.schemas import ExamplePage, ExampleSummary, JobSummary, Split
from swapdown.schemas import ChatExample

PAGE_SIZE = 50


def list_jobs(connection: Connection[DictRow]) -> list[JobSummary]:
    """Every job in the workspace, the one with the most calls first."""
    rows = connection.execute(
        """
        SELECT id, name, description,
            (SELECT count(*) FROM calls WHERE job_id = jobs.id) AS calls,
            (SELECT count(*) FROM training_examples
                WHERE job_id = jobs.id AND split = 'train') AS train_examples,
            (SELECT count(*) FROM training_examples
                WHERE job_id = jobs.id AND split = 'validation') AS validation_examples,
            (SELECT count(*) FROM training_runs WHERE job_id = jobs.id) AS training_runs,
            (SELECT coalesce(sum(coalesce(questions,
                    (SELECT count(*) FROM exam_cases WHERE exam_id = exams.id))), 0)
                FROM exams WHERE job_id = jobs.id) AS exam_cases,
            (SELECT to_json(newest) FROM (
                SELECT what_it_does, reason, label, how_to_check, read_by, calls_read, labelled_at
                FROM job_labels WHERE job_id = jobs.id ORDER BY labelled_at DESC LIMIT 1
            ) AS newest) AS label
        FROM jobs ORDER BY calls DESC, name
        """
    )
    return [JobSummary.model_validate(row) for row in rows]


def set_volume(connection: Connection[DictRow], job_id: UUID, calls_per_month: int) -> bool:
    """Remember how often a job runs. False when this workspace has no such job."""
    query = "UPDATE jobs SET calls_per_month = %s WHERE id = %s"
    return connection.execute(query, [calls_per_month, job_id]).rowcount == 1


def list_examples(
    connection: Connection[DictRow], job_id: UUID, split: Split, page: int
) -> ExamplePage:
    """One page of a job's training examples. The preview is the question, not the instructions."""
    total = connection.execute(
        "SELECT count(*) AS examples FROM training_examples WHERE job_id = %s AND split = %s",
        [job_id, split],
    ).fetchone()
    rows = connection.execute(
        """
        SELECT id, position, preview(messages -> -2 ->> 'content') AS preview
        FROM training_examples WHERE job_id = %s AND split = %s
        ORDER BY position LIMIT %s OFFSET %s
        """,
        [job_id, split, PAGE_SIZE, page * PAGE_SIZE],
    )
    examples = [ExampleSummary.model_validate(row) for row in rows]
    return ExamplePage(total=total["examples"], examples=examples)


def get_example(connection: Connection[DictRow], example_id: UUID) -> ChatExample | None:
    """One training example in full, or None when this workspace has no such example."""
    row = connection.execute(
        "SELECT messages FROM training_examples WHERE id = %s", [example_id]
    ).fetchone()
    return ChatExample.model_validate(row) if row else None


def list_runs(connection: Connection[DictRow], job_id: UUID) -> list[RunDetail]:
    """A job's training runs, newest first, each with its scores before and after."""
    runs = connection.execute(
        "SELECT * FROM training_runs WHERE job_id = %s ORDER BY created_at DESC", [job_id]
    ).fetchall()
    details = []
    for run in runs:
        scores = connection.execute(
            """
            SELECT exam_results.* FROM exam_results JOIN exams ON exams.id = exam_id
            WHERE training_run_id = %s ORDER BY exams.locked_at
            """,
            [run["id"]],
        )
        # The newest exam comes last, so its scores are the ones kept.
        by_kind = {row["kind"]: pick_fields(Score, row) for row in scores}
        fields = {name: value for name, value in run.items() if name in RunDetail.model_fields}
        fields["before"] = by_kind.get(Kind.READY_MADE)
        fields["after"] = by_kind.get(Kind.TRAINED)
        details.append(RunDetail.model_validate(fields))
    return details


def pick_fields(model: type[Score], row: DictRow) -> Score:
    """Build a score from a row that also holds ids."""
    return model.model_validate({name: row[name] for name in model.model_fields})
