"""The comparison page: every model on the same exam, the verdict, and the answers behind it."""

from uuid import UUID

from psycopg import Connection
from psycopg.rows import DictRow

from swapdown.hosted.schemas import (
    CaseAnswer,
    CaseDetail,
    CaseSummary,
    Comparison,
    Kind,
    ResultRow,
)
from swapdown.hosted.verdict import close_enough, decide

PREVIEW_CHARACTERS = 160


def load_comparison(
    connection: Connection[DictRow], job_id: UUID, max_drop: float, min_cases: int
) -> Comparison | None:
    """A job's newest exam with everyone's results, or None before the first exam."""
    exam = connection.execute(
        """
        SELECT id AS exam_id, description, limits, locked_at,
            (SELECT count(*) FROM exam_cases WHERE exam_id = exams.id) AS cases
        FROM exams WHERE job_id = %s ORDER BY locked_at DESC LIMIT 1
        """,
        [job_id],
    ).fetchone()
    if exam is None:
        return None
    results = exam_results(connection, exam["exam_id"], max_drop)
    verdict = decide(results, exam["cases"], max_drop, min_cases)
    return Comparison(**exam, max_score_drop=max_drop, verdict=verdict, results=results)


def exam_results(
    connection: Connection[DictRow], exam_id: UUID, max_drop: float
) -> list[ResultRow]:
    """Every model's line, best score first. Averages ignore answers nobody measured."""
    rows = connection.execute(
        """
        SELECT label, kind, score, low, high, gap_low, gap_high, measures,
            input_usd_per_million, output_usd_per_million, note,
            kind = 'ready_made' AND training_run_id IS NOT NULL AS before_training,
            (SELECT avg(latency_ms)::float FROM exam_answers
                WHERE result_id = exam_results.id) AS mean_latency_ms,
            (SELECT avg(cost_usd) * 1000 FROM exam_answers
                WHERE result_id = exam_results.id) AS cost_per_thousand
        FROM exam_results WHERE exam_id = %s ORDER BY score DESC
        """,
        [exam_id],
    )
    results = []
    for row in rows:
        result = ResultRow(**row, close_enough=None)
        if result.kind != Kind.CURRENT:
            result.close_enough = close_enough(result, max_drop)
        results.append(result)
    return results


def list_cases(connection: Connection[DictRow], exam_id: UUID) -> list[CaseSummary]:
    """Every question on an exam, in order."""
    rows = connection.execute(
        """
        SELECT id, position, left(input, %s) AS preview
        FROM exam_cases WHERE exam_id = %s ORDER BY position
        """,
        [PREVIEW_CHARACTERS, exam_id],
    )
    return [CaseSummary.model_validate(row) for row in rows]


def get_case(connection: Connection[DictRow], case_id: UUID) -> CaseDetail | None:
    """One question with every model's answer, or None when this workspace has no such case."""
    case = connection.execute(
        "SELECT input, answer_key FROM exam_cases WHERE id = %s", [case_id]
    ).fetchone()
    if case is None:
        return None
    rows = connection.execute(
        """
        SELECT label, output, latency_ms, cost_usd
        FROM exam_answers JOIN exam_results ON exam_results.id = exam_answers.result_id
        WHERE case_id = %s ORDER BY score DESC
        """,
        [case_id],
    )
    answers = [CaseAnswer.model_validate(row) for row in rows]
    return CaseDetail(**case, answers=answers)
