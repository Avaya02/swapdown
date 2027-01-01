"""Save copies of a workspace's calls. Reading them is in traces.py."""

from datetime import datetime
from uuid import UUID

from psycopg import Connection
from psycopg.rows import DictRow
from psycopg.types.json import Json

from swapdown.calls import LogRow
from swapdown.hosted.schemas import NewCall
from swapdown.messages import readable_messages, tool_names

MEASUREMENTS = ["latency_ms", "input_tokens", "output_tokens", "cost_usd"]


def read_log_row(row: LogRow) -> NewCall:
    """A received copy, in the same format swapdown import reads. What it left out stays unknown."""
    metadata = dict(row.metadata)
    if row.step:
        metadata["step_name"] = row.step
    if row.tools:
        metadata["tools"] = tool_names(row.tools)
    return NewCall(
        trace_id=row.trace_id,
        run_id=row.run_id or None,
        called_at=row.created_at,
        model=row.model,
        input=readable_messages(row.messages) if row.messages else row.input,
        output=row.output,
        metadata=metadata,
        **{name: getattr(row, name) for name in MEASUREMENTS if name in row.model_fields_set},
    )


def job_for_step(connection: Connection[DictRow], step_name: str) -> UUID:
    """The job with this name, made here when it is the first call for it."""
    connection.execute("INSERT INTO jobs (name) VALUES (%s) ON CONFLICT DO NOTHING", [step_name])
    job = connection.execute("SELECT id FROM jobs WHERE name = %s", [step_name]).fetchone()
    return job["id"]


def save_calls(
    connection: Connection[DictRow], calls: list[NewCall], source: str, job_id: UUID | None
) -> int:
    """Save calls and return how many were new. A trace_id already here is left as it was."""
    rows = []
    for call in calls:
        size = len(call.model_dump_json().encode("utf-8"))
        fields = call.model_dump() | {"metadata": Json(call.metadata), "size_bytes": size}
        rows.append(fields | {"source": source, "job_id": job_id})
    with connection.cursor() as cursor:
        cursor.executemany(
            """
            INSERT INTO calls (source, job_id, trace_id, run_id, called_at, model, input, output,
                latency_ms, input_tokens, output_tokens, cost_usd, metadata, size_bytes)
            VALUES (%(source)s, %(job_id)s, %(trace_id)s, %(run_id)s, %(called_at)s, %(model)s,
                %(input)s, %(output)s, %(latency_ms)s, %(input_tokens)s, %(output_tokens)s,
                %(cost_usd)s, %(metadata)s, %(size_bytes)s)
            ON CONFLICT DO NOTHING
            """,
            rows,
        )
        return cursor.rowcount


def receive_call(connection: Connection[DictRow], call: NewCall) -> bool:
    """Save a copy a customer sent, under the job its step name says. False if it was here."""
    step_name = call.metadata.get("step_name")
    job_id = job_for_step(connection, step_name) if step_name else None
    return save_calls(connection, [call], "received", job_id) == 1


def last_received(connection: Connection[DictRow]) -> datetime | None:
    """When the newest copy sent with the key arrived, or None before the first."""
    query = "SELECT max(saved_at) AS saved_at FROM calls WHERE source = 'received'"
    return connection.execute(query).fetchone()["saved_at"]
