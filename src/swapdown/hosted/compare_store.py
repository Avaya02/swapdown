"""Read the calls a comparison asks again, and keep track of how it goes."""

from uuid import UUID

from psycopg import Connection
from psycopg.rows import DictRow

from swapdown.hosted.compare_schemas import CompareRun, Question, QuestionSet
from swapdown.hosted.database import Database

# Different questions only. Calls that used tools are left out, because we save only the tools'
# names, and another model would need to know what each one does.
USABLE = """
    WITH usable AS (
        SELECT DISTINCT ON (md5(input)) id, model, input, output, latency_ms, cost_usd,
            input_tokens, output_tokens
        FROM calls WHERE job_id = %(job_id)s AND output <> ''
            AND metadata ->> 'tools' IS NULL AND is_one_question(input)
        ORDER BY md5(input), called_at DESC
    ), todays AS (
        SELECT * FROM usable WHERE model = (SELECT mode() WITHIN GROUP (ORDER BY model) FROM usable)
    )
"""


def count_questions(connection: Connection[DictRow], job_id: UUID) -> QuestionSet:
    """How many of a job's calls can be asked again. Today's model is the one that answered most."""
    row = connection.execute(
        f"""
        {USABLE}
        SELECT min(model) AS todays_model, count(*) AS usable_calls,
            coalesce(avg(length(input)), 0)::float AS mean_input_characters,
            coalesce(avg(length(output)), 0)::float AS mean_output_characters
        FROM todays
        """,
        {"job_id": job_id},
    ).fetchone()
    return QuestionSet.model_validate(row)


def pick_questions(connection: Connection[DictRow], job_id: UUID, most: int) -> list[Question]:
    """A random choice of the job's calls."""
    rows = connection.execute(
        f"""
        {USABLE}
        SELECT id AS call_id, input, output, latency_ms, cost_usd, input_tokens, output_tokens
        FROM todays ORDER BY random() LIMIT %(most)s
        """,
        {"job_id": job_id, "most": most},
    )
    return [Question.model_validate(row) for row in rows]


def count_recent_runs(connection: Connection[DictRow]) -> int:
    """How many comparisons the workspace started in the last 24 hours."""
    query = "SELECT count(*) AS runs FROM comparisons WHERE started_at > now() - interval '1 day'"
    return connection.execute(query).fetchone()["runs"]


def start_run(connection: Connection[DictRow], job_id: UUID, questions: int) -> UUID | None:
    """Note that a comparison started, or None when the workspace has one running already."""
    row = connection.execute(
        """
        INSERT INTO comparisons (job_id, questions) VALUES (%s, %s)
        ON CONFLICT (workspace_id) WHERE state = 'running' DO NOTHING RETURNING id
        """,
        [job_id, questions],
    ).fetchone()
    return row["id"] if row else None


def save_progress(
    connection: Connection[DictRow], run_id: UUID, answered: int, cost_usd: float
) -> None:
    """Note how far a comparison is."""
    connection.execute(
        "UPDATE comparisons SET answered = %s, cost_usd = %s WHERE id = %s",
        [answered, cost_usd, run_id],
    )


def finish_run(connection: Connection[DictRow], run_id: UUID, problem: str = "") -> None:
    """Note that a comparison ended, and what went wrong if anything did."""
    connection.execute(
        "UPDATE comparisons SET state = %s, problem = %s WHERE id = %s",
        ["failed" if problem else "done", problem, run_id],
    )


def newest_run(connection: Connection[DictRow], job_id: UUID) -> CompareRun | None:
    """How the job's newest comparison is going, or None before the first one."""
    row = connection.execute(
        """
        SELECT state, problem, questions, answered, cost_usd, started_at
        FROM comparisons WHERE job_id = %s ORDER BY started_at DESC LIMIT 1
        """,
        [job_id],
    ).fetchone()
    return CompareRun.model_validate(row) if row else None


def close_lost_runs(database: Database) -> None:
    """End the comparisons a restart of the server cut off, in every workspace."""
    with database.accounts.connection() as connection:
        connection.execute(
            "UPDATE comparisons SET state = 'failed', problem = %s WHERE state = 'running'",
            ["The server restarted in the middle. Start it again."],
        )
