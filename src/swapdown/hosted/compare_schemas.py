"""Data shapes of a comparison started in the app: its questions, the marks, and how it goes."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from swapdown.hosted.schemas import Measured
from swapdown.schemas import StrictModel


class Answer(Measured):
    """One model's answer to one question."""

    output: str


class Question(Answer):
    """One of the job's calls, asked again. Its output is what today's model answered."""

    call_id: UUID
    input: str
    input_tokens: int | None
    output_tokens: int | None


class QuestionSet(StrictModel):
    """What a comparison of one job would ask, and roughly how much text that is."""

    # None when none of the job's calls can be asked again.
    todays_model: str | None
    usable_calls: int
    mean_input_characters: float
    mean_output_characters: float


class Mark(StrictModel):
    """Whether one answer is right, with the reason written first."""

    why: str = Field(max_length=1000)
    is_right: bool


class GradeReply(StrictModel):
    """The form the grader fills in for one question. Anything else it sends is rejected."""

    right_answer: str = Field(min_length=1)
    marks: dict[str, Mark]


class GradedAnswer(Answer, Mark):
    """One model's answer with its mark."""


class GradedQuestion(StrictModel):
    """One question's marked answers: today's model first, then the others in their order."""

    right_answer: str
    answers: list[GradedAnswer]


class CompareRun(StrictModel):
    """How a comparison is going."""

    state: Literal["running", "done", "failed"]
    problem: str
    questions: int
    answered: int
    cost_usd: float
    started_at: datetime


class CompareOptions(StrictModel):
    """What comparing models on one job would do, so the page can say it before anyone agrees."""

    # False when this server has no keys for it.
    is_open: bool
    # Whether this would be the account's one free comparison, and why it can't have it (or empty).
    is_free: bool
    free_problem: str
    todays_model: str | None
    usable_calls: int
    min_calls: int
    questions: int
    candidates: list[str]
    grader: str
    estimate_usd: float
    newest_run: CompareRun | None


class JobVolume(StrictModel):
    """How many times a month the job runs, as typed on its page."""

    calls_per_month: int = Field(ge=1, le=1_000_000_000)


class KnownAnswer(StrictModel):
    """A made-up answer, with the right mark written down first."""

    text: str
    is_right: bool


class GradeCase(StrictModel):
    """One made-up question for the grader, with answers a person marked first."""

    name: str
    instructions: str
    question: str
    answers: list[KnownAnswer]


class GradeMistake(StrictModel):
    """One answer the grader marked wrongly, or a question it gave no usable marks for."""

    name: str
    answer: str
    should_be_right: bool
    why: str


class GradeCheck(StrictModel):
    """One run of the grader's own exam, as saved in runs/grade-checks/."""

    checked_at: datetime
    model_id: str
    pass_mark: float
    answers: int
    cost_usd: float
    mistakes: list[GradeMistake]

    @property
    def right(self) -> int:
        """How many marks were right."""
        return self.answers - len(self.mistakes)

    @property
    def passed(self) -> bool:
        """Whether enough of the marks were right."""
        return self.right >= self.pass_mark * self.answers
