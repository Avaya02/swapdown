"""A workspace's calls: save new copies, list them, open one."""

from uuid import UUID

from psycopg import Connection
from psycopg.rows import DictRow
from psycopg.types.json import Json

from swapdown.calls import LogRow
from swapdown.hosted.schemas import CallDetail, CallPage, CallSummary, ModelCount, NewCall
from swapdown.messages import readable_messages, tool_names

PAGE_SIZE = 50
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
            INSERT INTO calls (source, job_id, trace_id, called_at, model, input, output,
                latency_ms, input_tokens, output_tokens, cost_usd, metadata, size_bytes)
            VALUES (%(source)s, %(job_id)s, %(trace_id)s, %(called_at)s, %(model)s, %(input)s,
                %(output)s, %(latency_ms)s, %(input_tokens)s, %(output_tokens)s, %(cost_usd)s,
                %(metadata)s, %(size_bytes)s)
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


def list_calls(connection: Connection[DictRow], model: str, search: str, page: int) -> CallPage:
    """One page of calls, newest first. An empty model or search matches every call."""
    filters = {"model": model, "search": search, "size": PAGE_SIZE, "skip": page * PAGE_SIZE}
    # strpos finds plain text, so a % or _ in the search has no special meaning.
    matching = """
        FROM calls LEFT JOIN jobs ON jobs.id = calls.job_id
        WHERE (%(model)s = '' OR calls.model = %(model)s)
        AND (%(search)s = '' OR strpos(lower(calls.input), lower(%(search)s)) > 0
            OR strpos(lower(calls.output), lower(%(search)s)) > 0)
    """
    total = connection.execute(f"SELECT count(*) AS calls {matching}", filters).fetchone()
    rows = connection.execute(
        f"""
        SELECT calls.id, calls.called_at, calls.source, calls.model, jobs.name AS job_name,
            preview(calls.input) AS preview
        {matching}
        ORDER BY calls.called_at DESC, calls.id LIMIT %(size)s OFFSET %(skip)s
        """,
        filters,
    )
    models = connection.execute(
        "SELECT model, count(*) AS calls FROM calls GROUP BY model ORDER BY count(*) DESC, model"
    )
    return CallPage(
        total=total["calls"],
        calls=[CallSummary.model_validate(row) for row in rows],
        models=[ModelCount.model_validate(row) for row in models],
    )


def get_call(connection: Connection[DictRow], call_id: UUID) -> CallDetail | None:
    """One call in full, or None when this workspace has no such call."""
    row = connection.execute(
        """
        SELECT calls.id, calls.source, jobs.name AS job_name, trace_id, called_at, model, input,
            output, latency_ms, input_tokens, output_tokens, cost_usd, metadata
        FROM calls LEFT JOIN jobs ON jobs.id = calls.job_id
        WHERE calls.id = %s
        """,
        [call_id],
    ).fetchone()
    return CallDetail.model_validate(row) if row else None
