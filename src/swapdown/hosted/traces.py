"""A workspace's traces: one per agent run, or per call that belongs to no run."""

from uuid import UUID

from psycopg import Connection
from psycopg.rows import DictRow

from swapdown.hosted.schemas import (
    CallDetail,
    ModelCount,
    TraceDetail,
    TraceFilter,
    TracePage,
    TraceSummary,
    TraceTotals,
)

PAGE_SIZE = 50
# Calls with the same key are one trace.
TRACE_KEY = "coalesce(calls.run_id, calls.id::text)"
# A trace matches when any of its calls does, and is then shown whole.
# strpos finds plain text, so a % or _ in the search has no special meaning.
MATCHING = f"""
    WITH matching AS (
        SELECT {TRACE_KEY} AS key FROM calls GROUP BY 1
        HAVING bool_or(%(model)s = '' OR model = %(model)s)
        AND bool_or(%(job_id)s::uuid IS NULL OR job_id = %(job_id)s::uuid)
        AND bool_or(%(search)s = '' OR strpos(lower(input), lower(%(search)s)) > 0
            OR strpos(lower(output), lower(%(search)s)) > 0)
    )
"""


def list_traces(connection: Connection[DictRow], wanted: TraceFilter) -> TracePage:
    """One page of traces, newest first, with the totals of every trace that matches."""
    filters = wanted.model_dump() | {"size": PAGE_SIZE, "skip": wanted.page * PAGE_SIZE}
    totals = connection.execute(
        f"""
        {MATCHING}
        SELECT count(DISTINCT {TRACE_KEY}) AS traces, count(*) AS calls,
            avg(latency_ms)::float AS mean_latency_ms, count(latency_ms) AS timed_calls,
            sum(cost_usd) AS cost_usd, count(cost_usd) AS priced_calls
        FROM calls WHERE {TRACE_KEY} IN (SELECT key FROM matching)
        """,
        filters,
    ).fetchone()
    models = connection.execute(
        "SELECT model, count(*) AS calls FROM calls GROUP BY model ORDER BY count(*) DESC, model"
    )
    return TracePage(
        totals=TraceTotals.model_validate(totals),
        traces=trace_rows(connection, filters),
        models=[ModelCount.model_validate(row) for row in models],
    )


def trace_rows(connection: Connection[DictRow], filters: dict[str, object]) -> list[TraceSummary]:
    """The rows of one page. A sum is unknown when any of its calls was not measured."""
    rows = connection.execute(
        f"""
        {MATCHING}, page AS (
            SELECT (array_agg(calls.id ORDER BY called_at, calls.id))[1] AS id,
                min(called_at) AS started_at, count(*) AS calls,
                array_agg(DISTINCT model) AS models,
                array_remove(array_agg(DISTINCT jobs.name), NULL) AS jobs,
                CASE WHEN count(*) = count(latency_ms) THEN sum(latency_ms) END AS latency_ms,
                CASE WHEN count(*) = count(cost_usd) THEN sum(cost_usd) END AS cost_usd
            FROM calls LEFT JOIN jobs ON jobs.id = calls.job_id
            WHERE {TRACE_KEY} IN (SELECT key FROM matching)
            GROUP BY {TRACE_KEY}
            ORDER BY started_at DESC, id LIMIT %(size)s OFFSET %(skip)s
        )
        SELECT page.*, preview(asked(calls.input)) AS preview
        FROM page JOIN calls ON calls.id = page.id ORDER BY started_at DESC, page.id
        """,
        filters,
    )
    return [TraceSummary.model_validate(row) for row in rows]


def get_trace(connection: Connection[DictRow], call_id: UUID) -> TraceDetail | None:
    """The whole trace a call belongs to, or None when this workspace has no such call."""
    rows = connection.execute(
        f"""
        SELECT calls.id, calls.source, jobs.name AS job_name, trace_id, run_id, called_at, model,
            input, output, latency_ms, input_tokens, output_tokens, cost_usd, metadata
        FROM calls LEFT JOIN jobs ON jobs.id = calls.job_id
        WHERE {TRACE_KEY} = (SELECT {TRACE_KEY} FROM calls WHERE id = %s)
        ORDER BY called_at, calls.id
        """,
        [call_id],
    ).fetchall()
    return TraceDetail(calls=[CallDetail.model_validate(row) for row in rows]) if rows else None
