"""The comparison page: every model on the same exam, the verdict, and the answers behind it."""

from uuid import UUID

from psycopg import Connection
from psycopg.rows import DictRow

from swapdown.hosted.exam_schemas import (
    CaseAnswer,
    CaseDetail,
    CaseSummary,
    Comparison,
    Kind,
    ResultRow,
)
from swapdown.hosted.verdict import Rule, close_enough, decide


def load_comparison(connection: Connection[DictRow], job_id: UUID, rule: Rule) -> Comparison | None:
    """A job's newest exam with everyone's results, or None before the first exam."""
    exam = connection.execute(
        """
        SELECT exams.id AS exam_id, exams.description, limits, locked_at, graded_by,
            calls_per_month,
            coalesce(questions,
                (SELECT count(*) FROM exam_cases WHERE exam_id = exams.id)) AS cases
        FROM exams JOIN jobs ON jobs.id = job_id
        WHERE job_id = %s ORDER BY locked_at DESC LIMIT 1
        """,
        [job_id],
    ).fetchone()
    if exam is None:
        return None
    results = exam_results(connection, exam["exam_id"], rule.max_drop)
    return Comparison(
        **exam,
        max_score_drop=rule.max_drop,
        gpu_usd_per_month=rule.gpu_usd_per_month,
        verdict=decide(results, exam["cases"], exam["calls_per_month"], rule),
        results=results,
    )


def exam_results(
    connection: Connection[DictRow], exam_id: UUID, max_drop: float
) -> list[ResultRow]:
    """Every model's line, best score first."""
    rows = connection.execute(
        """
        SELECT label, kind, score, low, high, gap_low, gap_high, measures,
            input_usd_per_million, output_usd_per_million, note,
            mean_latency_ms, cost_per_thousand, cost_is_estimated,
            kind = 'ready_made' AND training_run_id IS NOT NULL AS before_training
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
        SELECT id, position, preview(input) AS preview
        FROM exam_cases WHERE exam_id = %s ORDER BY position
        """,
        [exam_id],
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
        SELECT label, output, latency_ms, cost_usd, is_right, why
        FROM exam_answers JOIN exam_results ON exam_results.id = exam_answers.result_id
        WHERE case_id = %s ORDER BY score DESC
        """,
        [case_id],
    )
    answers = [CaseAnswer.model_validate(row) for row in rows]
    return CaseDetail(**case, answers=answers)
