"""Read what a job's label is based on, and save the label. Nothing here asks a model."""

from uuid import UUID

from psycopg import Connection
from psycopg.rows import DictRow

from swapdown.hosted.label import LONGEST_INSTRUCTIONS, shorten, split_input, to_sample
from swapdown.hosted.label_schemas import JobFacts, JobLabel, JobToRead, LabelReply

# A conversation is saved as JSON, where a quote inside a message is written \" and can't match.
HAS_TOOLS = """(metadata ->> 'tools' IS NOT NULL
    OR starts_with(input, '[{"role"') AND strpos(input, '"role": "tool"') > 0)"""
CONTINUES_A_CHAT = """(starts_with(input, '[{"role"')
    AND strpos(input, '"role": "assistant"') > 0)"""


def count_facts(connection: Connection[DictRow], job_id: UUID) -> JobFacts:
    """What can be counted over all of a job's calls."""
    row = connection.execute(
        f"""
        SELECT count(*) AS calls,
            count(*) FILTER (WHERE {HAS_TOOLS}) AS calls_with_tools,
            count(*) FILTER (WHERE {CONTINUES_A_CHAT}) AS calls_that_continue_a_chat,
            count(DISTINCT md5(output)) AS different_answers,
            CASE WHEN count(*) = count(cost_usd) THEN sum(cost_usd) END AS total_cost_usd
        FROM calls WHERE job_id = %s
        """,
        [job_id],
    ).fetchone()
    return JobFacts.model_validate(row)


def read_job(connection: Connection[DictRow], job_id: UUID, samples: int) -> JobToRead | None:
    """A job's facts, newest instructions and a few calls, or None when it is not here."""
    job = connection.execute("SELECT name FROM jobs WHERE id = %s", [job_id]).fetchone()
    if job is None:
        return None
    # One call from each part of the job's life, so the samples are not all from one busy minute.
    rows = connection.execute(
        """
        SELECT DISTINCT ON (part) input, output FROM (
            SELECT id, called_at, input, output,
                ntile(%s) OVER (ORDER BY called_at, id) AS part
            FROM calls WHERE job_id = %s
        ) AS parts ORDER BY part, called_at, id
        """,
        [samples, job_id],
    )
    instructions = ""
    sample_calls = []
    for row in rows:
        sent, asked = split_input(row["input"])
        instructions = sent or instructions
        sample_calls.append(to_sample(asked, row["output"]))
    return JobToRead(
        name=job["name"],
        facts=count_facts(connection, job_id),
        instructions=shorten(instructions, LONGEST_INSTRUCTIONS),
        samples=sample_calls,
    )


def save_label(
    connection: Connection[DictRow],
    job_id: UUID,
    reply: LabelReply,
    read_by: str,
    calls_read: int,
    cost_usd: float,
) -> JobLabel:
    """Keep a label. Earlier ones stay in the table, and the newest is shown."""
    fields = reply.model_dump() | {"read_by": read_by, "calls_read": calls_read}
    row = connection.execute(
        """
        INSERT INTO job_labels (job_id, label, what_it_does, reason, how_to_check, read_by,
            calls_read, cost_usd)
        VALUES (%(job_id)s, %(label)s, %(what_it_does)s, %(reason)s, %(how_to_check)s,
            %(read_by)s, %(calls_read)s, %(cost_usd)s)
        RETURNING labelled_at
        """,
        fields | {"job_id": job_id, "cost_usd": cost_usd},
    ).fetchone()
    return JobLabel.model_validate(fields | row)
