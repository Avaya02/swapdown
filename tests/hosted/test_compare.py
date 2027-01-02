"""Asking and marking without a database: retries, failures, the spending limit, the scores."""

import json
from uuid import uuid4

import pytest

from swapdown.hosted import compare
from swapdown.hosted.compare import NO_ANSWER, CompareProblem, grade_question, grade_questions
from swapdown.hosted.compare_exam import Contender, make_exam
from swapdown.hosted.compare_schemas import GradedQuestion, Question
from swapdown.hosted.exam_schemas import Kind
from swapdown.hosted.prices import Price
from swapdown.models.base import ModelError, ModelResponse

from .test_grade import FakeGrader


class FakeModel:
    """Gives the same answer every time, after failing a number of times."""

    def __init__(self, text: str, failures: int = 0) -> None:
        self.name = text
        self.text = text
        self.failures = failures
        self.sent: list[tuple[str, str]] = []

    def complete(self, system_prompt: str, user_prompt: str) -> ModelResponse:
        self.sent.append((system_prompt, user_prompt))
        if self.failures:
            self.failures -= 1
            raise ModelError("busy")
        return ModelResponse(self.text, 10, 5, 200, 0.001)


def make_question(output: str = "billing", **fields: object) -> Question:
    messages = [
        {"role": "system", "content": "Sort."},
        {"role": "user", "content": "Charged twice"},
    ]
    values = {"call_id": uuid4(), "input": json.dumps(messages), "output": output}
    unknown = {"input_tokens": None, "output_tokens": None}
    return Question.model_validate(values | unknown | fields)


@pytest.fixture(autouse=True)
def no_waiting(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(compare, "WAIT_SECONDS", 0)


def test_every_model_gets_the_same_messages_and_a_mark() -> None:
    good, bad = FakeModel("billing"), FakeModel("sales")
    graded, asking_usd, grading_usd = grade_question(
        [good, bad], FakeGrader(), make_question(latency_ms=900)
    )
    assert good.sent == bad.sent == [("Sort.", "Charged twice")]
    assert [answer.is_right for answer in graded.answers] == [True, True, False]
    assert [answer.latency_ms for answer in graded.answers] == [900, 200, 200]
    assert (asking_usd, grading_usd) == pytest.approx((0.002, 0.002))


def test_a_busy_model_is_asked_again_and_a_dead_one_gives_no_answer() -> None:
    busy, dead = FakeModel("billing", failures=2), FakeModel("sales", failures=99)
    graded, _, _ = grade_question([dead, busy], FakeGrader(), make_question())
    assert [answer.is_right for answer in graded.answers] == [True, False, True]
    assert graded.answers[1].why == NO_ANSWER
    assert graded.answers[1].cost_usd is None


def test_it_stops_when_it_costs_too_much() -> None:
    questions = [make_question() for _ in range(5)]
    seen = []
    with pytest.raises(CompareProblem, match="cost more than"):
        grade_questions(
            [FakeModel("billing")],
            FakeGrader(),
            questions,
            workers=1,
            max_usd=0.005,
            max_asking_usd=1,
            on_answered=lambda answered, cost_usd: seen.append(answered),
        )
    assert seen == [1, 2]


def test_it_stops_when_the_answers_alone_cost_too_much() -> None:
    seen = []
    with pytest.raises(CompareProblem, match="the answers cost more than"):
        grade_questions(
            [FakeModel("billing")],
            FakeGrader(),
            [make_question() for _ in range(5)],
            workers=1,
            max_usd=1,
            max_asking_usd=0.0015,
            on_answered=lambda answered, cost_usd: seen.append(answered),
        )
    assert seen == [1, 2]


def test_a_grader_that_keeps_failing_ends_it() -> None:
    with pytest.raises(CompareProblem, match="marks the answers"):
        grade_questions(
            [FakeModel("billing")],
            FakeGrader(skip="A"),
            [make_question()],
            workers=1,
            max_usd=1,
            max_asking_usd=1,
            on_answered=lambda answered, cost_usd: None,
        )


def grade_all(models: list[FakeModel], questions: list[Question]) -> list[GradedQuestion]:
    return [grade_question(models, FakeGrader(), question)[0] for question in questions]


def test_scores_gaps_and_measured_costs() -> None:
    questions = [make_question(cost_usd=0.01), make_question("sales", cost_usd=0.03)]
    graded = grade_all([FakeModel("billing")], questions)
    contenders = [Contender("big", None), Contender("Tiny", Price(prompt=1e-7, completion=5e-7))]
    exam = make_exam(contenders, questions, graded, unmarked=1, grader="Judge")
    todays, tiny = exam.results
    assert (todays.kind, todays.score, todays.gap_low) == (Kind.CURRENT, 0.5, None)
    assert (tiny.kind, tiny.score, tiny.input_usd_per_million) == (Kind.READY_MADE, 1.0, 0.1)
    assert tiny.gap_low < 0.5 < tiny.gap_high
    assert exam.graded_by == "Judge"
    assert not todays.cost_is_estimated
    assert "1 questions" in exam.limits[-1]


def test_todays_unknown_cost_is_worked_out_from_its_list_price() -> None:
    questions = [
        make_question(input_tokens=1000, output_tokens=100),
        make_question(input_tokens=3000, output_tokens=100, cost_usd=9.0),
    ]
    graded = grade_all([FakeModel("billing")], questions)
    price = Price(prompt=1e-6, completion=1e-5)
    exam = make_exam([Contender("big", price), Contender("Tiny", None)], questions, graded, 0, "J")
    assert exam.results[0].cost_per_thousand == pytest.approx(3.0)
    assert exam.results[0].cost_is_estimated


def test_a_model_that_did_not_answer_is_left_out_and_named() -> None:
    questions = [make_question()]
    graded = grade_all([FakeModel("x", failures=99), FakeModel("billing")], questions)
    contenders = [Contender(name, None) for name in ("big", "Dead", "Tiny")]
    exam = make_exam(contenders, questions, graded, 0, "Judge")
    assert [result.label for result in exam.results] == ["big", "Tiny"]
    assert any("Dead is left out" in limit for limit in exam.limits)
    with pytest.raises(CompareProblem):
        make_exam(contenders[:2], questions, grade_all([FakeModel("x", 99)], questions), 0, "J")
