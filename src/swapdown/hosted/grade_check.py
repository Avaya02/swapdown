"""An exam for the model that marks answers: made-up answers, with the right marks written first."""

from pathlib import Path

from pydantic import TypeAdapter

from swapdown.hosted.compare_schemas import GradeCase, GradeCheck, GradeMistake
from swapdown.hosted.grade import ask_for_grades
from swapdown.models.base import ModelClient, ModelError
from swapdown.schemas import utc_now

CASES_PATH = Path(__file__).parent / "grade_cases.json"


def load_cases(path: Path = CASES_PATH) -> list[GradeCase]:
    """The made-up questions and answers."""
    return TypeAdapter(list[GradeCase]).validate_json(path.read_bytes())


def check_grader(
    grader: ModelClient, model_id: str, cases: list[GradeCase], pass_mark: float
) -> GradeCheck:
    """Have the grader mark every answer. Without usable marks, all of a question's are wrong."""
    mistakes = []
    cost_usd = 0.0
    for case in cases:
        # The grader never sees the right marks.
        texts = [answer.text for answer in case.answers]
        try:
            _, marks, cost = ask_for_grades(
                grader, case.instructions, case.question, texts, case.name
            )
            cost_usd += cost
            given = [(mark.is_right, mark.why) for mark in marks]
        except ModelError as error:
            given = [(None, str(error)) for _ in case.answers]
        for answer, (is_right, why) in zip(case.answers, given, strict=True):
            if is_right != answer.is_right:
                mistakes.append(
                    GradeMistake(
                        name=case.name,
                        answer=answer.text,
                        should_be_right=answer.is_right,
                        why=why,
                    )
                )
    return GradeCheck(
        checked_at=utc_now(),
        model_id=model_id,
        pass_mark=pass_mark,
        answers=sum(len(case.answers) for case in cases),
        cost_usd=cost_usd,
        mistakes=mistakes,
    )
