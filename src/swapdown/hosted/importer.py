"""Load one finished job into a workspace: all of it, or nothing."""

from statistics import mean
from uuid import UUID

from psycopg import Connection
from psycopg.rows import DictRow
from psycopg.types.json import Json

from swapdown.hosted.calls import save_calls
from swapdown.hosted.clean import FindNames, clean
from swapdown.hosted.exam_schemas import JobImport, NewExam, NewResult, NewRun
from swapdown.hosted.schemas import Split
from swapdown.schemas import ChatExample


class ImportProblem(Exception):
    """Raised when a job can't be imported. Nothing is saved then."""


def import_job(connection: Connection[DictRow], data: JobImport, find_names: FindNames) -> UUID:
    """Save a job with its calls, examples, runs and exam, cleaned first. Returns the job's id."""
    data = clean(data, find_names)
    job = connection.execute(
        "INSERT INTO jobs (name, description) VALUES (%s, %s) ON CONFLICT DO NOTHING RETURNING id",
        [data.name, data.description],
    ).fetchone()
    if job is None:
        raise ImportProblem(f"This workspace already has a job called {data.name}.")
    save_calls(connection, data.calls, "imported", job["id"])
    save_examples(connection, job["id"], "train", data.train)
    save_examples(connection, job["id"], "validation", data.validation)
    run_ids = {run.name: save_run(connection, job["id"], run) for run in data.runs}
    save_exam(connection, job["id"], data.exam, run_ids)
    return job["id"]


def insert(connection: Connection[DictRow], table: str, fields: dict[str, object]) -> UUID:
    """Add one row and return its id. Table and field names come from this file, never a user."""
    names = ", ".join(fields)
    slots = ", ".join(f"%({name})s" for name in fields)
    query = f"INSERT INTO {table} ({names}) VALUES ({slots}) RETURNING id"
    return connection.execute(query, fields).fetchone()["id"]


def save_examples(
    connection: Connection[DictRow], job_id: UUID, split: Split, examples: list[ChatExample]
) -> None:
    """Save training examples in their original order."""
    rows = []
    for position, example in enumerate(examples):
        messages = Json([message.model_dump() for message in example.messages])
        rows.append([job_id, split, position, messages])
    with connection.cursor() as cursor:
        cursor.executemany(
            "INSERT INTO training_examples (job_id, split, position, messages) "
            "VALUES (%s, %s, %s, %s)",
            rows,
        )


def save_run(connection: Connection[DictRow], job_id: UUID, run: NewRun) -> UUID:
    """Save one training run."""
    fields = run.model_dump()
    fields["settings"] = Json(run.settings)
    fields["points"] = Json(run.points)
    return insert(connection, "training_runs", fields | {"job_id": job_id})


def save_exam(
    connection: Connection[DictRow],
    job_id: UUID,
    exam: NewExam,
    run_ids: dict[str, UUID],
    call_ids: list[UUID] | None = None,
) -> None:
    """Save an exam: its questions first, then every model's score and answers.

    call_ids are the calls its questions were copied from. Deleting a call deletes its question.
    """
    fields = {
        "job_id": job_id,
        "description": exam.description,
        "limits": Json(exam.limits),
        "locked_at": exam.locked_at,
        "graded_by": exam.graded_by,
        "questions": len(exam.cases),
    }
    exam_id = insert(connection, "exams", fields)
    case_ids = []
    for position, case in enumerate(exam.cases):
        row = {"exam_id": exam_id, "position": position, "input": case.input}
        row["call_id"] = call_ids[position] if call_ids else None
        case_ids.append(
            insert(connection, "exam_cases", row | {"answer_key": Json(case.answer_key)})
        )
    for result in exam.results:
        if len(result.answers) != len(case_ids):
            raise ImportProblem(
                f"{result.label} has {len(result.answers)} answers to {len(case_ids)} cases."
            )
        run_id = run_ids[result.run] if result.run else None
        save_result(connection, exam_id, result, run_id, case_ids)


def average(values: list[float | None]) -> float | None:
    """The average of what was measured, or None when nothing was."""
    measured = [value for value in values if value is not None]
    return mean(measured) if measured else None


def save_result(
    connection: Connection[DictRow],
    exam_id: UUID,
    result: NewResult,
    run_id: UUID | None,
    case_ids: list[UUID],
) -> None:
    """Save one model's score, then its answer to every case."""
    fields = result.model_dump(exclude={"run", "answers"})
    fields["measures"] = Json(result.measures)
    # Averages stay with the score, because the answers may be deleted later.
    if result.mean_latency_ms is None:
        fields["mean_latency_ms"] = average([answer.latency_ms for answer in result.answers])
    if result.cost_per_thousand is None:
        cost_usd = average([answer.cost_usd for answer in result.answers])
        fields["cost_per_thousand"] = None if cost_usd is None else cost_usd * 1000
    links = {"exam_id": exam_id, "training_run_id": run_id}
    result_id = insert(connection, "exam_results", fields | links)
    rows = []
    for answer in result.answers:
        ids = {"result_id": result_id, "case_id": case_ids[answer.case]}
        rows.append(answer.model_dump(exclude={"case"}) | ids)
    with connection.cursor() as cursor:
        cursor.executemany(
            """
            INSERT INTO exam_answers (result_id, case_id, output, latency_ms, cost_usd, is_right,
                why)
            VALUES (%(result_id)s, %(case_id)s, %(output)s, %(latency_ms)s, %(cost_usd)s,
                %(is_right)s, %(why)s)
            """,
            rows,
        )
