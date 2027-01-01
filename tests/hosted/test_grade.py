"""The grader sees answers without their models, and only complete marks count."""

import json

import pytest

from swapdown.hosted.grade import ask_for_grades
from swapdown.hosted.grade_check import check_grader, load_cases
from swapdown.models.base import ModelError, ModelResponse


class FakeGrader:
    """Marks an answer right when it is "billing", and remembers what it was sent."""

    name = "grader"

    def __init__(self, skip: str = "") -> None:
        self.skip = skip
        self.sent: list[dict] = []

    def complete(self, system_prompt: str, user_prompt: str) -> ModelResponse:
        task = json.loads(user_prompt)
        self.sent.append(task)
        marks = {}
        for letter, answer in task["answers"].items():
            if letter != self.skip:
                marks[letter] = {"why": f"It says {answer}.", "is_right": answer == "billing"}
        reply = {"right_answer": "billing", "marks": marks}
        return ModelResponse(json.dumps(reply), 100, 50, 20, 0.002)


def test_marks_come_back_in_the_order_of_the_answers() -> None:
    answers = ["billing", "sales", "refund", "billing"]
    for seed in ("one", "two", "three"):
        grader = FakeGrader()
        right, marks, cost_usd = ask_for_grades(grader, "Sort.", "Charged twice", answers, seed)
        assert (right, cost_usd) == ("billing", 0.002)
        assert [mark.why for mark in marks] == [f"It says {answer}." for answer in answers]
        assert [mark.is_right for mark in marks] == [True, False, False, True]


def test_answers_are_shuffled_and_carry_no_model_names() -> None:
    answers = [f"answer {number}" for number in range(6)]
    orders = set()
    for seed in range(5):
        grader = FakeGrader()
        ask_for_grades(grader, "", "Hi", answers, str(seed))
        assert set(grader.sent[0]) == {"instructions", "question", "answers"}
        orders.add(tuple(grader.sent[0]["answers"].values()))
    assert len(orders) > 1


def test_the_fence_around_an_answer_is_not_marked() -> None:
    grader = FakeGrader()
    ask_for_grades(grader, "", "Hi", ['```json\n{"a": 1}\n```'], "seed")
    ask_for_grades(grader, "", "Hi", ["Use ``` here"], "seed")
    assert [task["answers"]["A"] for task in grader.sent] == ['{"a": 1}', "Use ``` here"]


def test_a_missing_mark_makes_the_reply_unusable() -> None:
    with pytest.raises(ModelError, match="every answer"):
        ask_for_grades(FakeGrader(skip="B"), "", "Hi", ["one", "two"], "seed")


def test_the_graders_exam_counts_every_wrong_mark() -> None:
    cases = load_cases()
    result = check_grader(FakeGrader(), "tiny", cases, 0.9)
    right_answers = sum(answer.is_right for case in cases for answer in case.answers)
    assert len(result.mistakes) == right_answers
    assert result.right == result.answers - right_answers
    assert not result.passed


def test_unusable_marks_are_all_wrong() -> None:
    result = check_grader(FakeGrader(skip="A"), "tiny", load_cases(), 0.9)
    assert result.right == 0
