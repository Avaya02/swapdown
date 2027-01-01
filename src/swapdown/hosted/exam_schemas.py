"""Data shapes of the hosted app: exams, training runs, the verdict, and a whole job's import."""

from datetime import datetime
from enum import StrEnum
from uuid import UUID

from pydantic import Field, JsonValue

from swapdown.hosted.schemas import Measured, NewCall
from swapdown.schemas import ChatExample, StrictModel, TrainingLog


class Kind(StrEnum):
    """What a model in a comparison is: today's model, one anyone can use, or one we trained."""

    CURRENT = "current"
    READY_MADE = "ready_made"
    TRAINED = "trained"


class Score(StrictModel):
    """One model's score on one exam, with how sure we are of it."""

    label: str
    kind: Kind
    score: float = Field(ge=0, le=1)
    # The score's likely range, and that of its difference from today's model.
    low: float = Field(ge=0, le=1)
    high: float = Field(ge=0, le=1)
    gap_low: float | None = Field(default=None, ge=-1, le=1)
    gap_high: float | None = Field(default=None, ge=-1, le=1)
    # Named shares this job is also judged on, such as how many real points an answer found.
    measures: dict[str, float] = Field(default_factory=dict)
    # List prices. None for a model with no price per token, such as one we host.
    input_usd_per_million: float | None = Field(default=None, ge=0)
    output_usd_per_million: float | None = Field(default=None, ge=0)
    # What the answers took on average. An estimate is today's list price times the text used.
    mean_latency_ms: float | None = Field(default=None, ge=0)
    cost_per_thousand: float | None = Field(default=None, ge=0)
    cost_is_estimated: bool = False
    note: str = ""


class NewRun(TrainingLog):
    """One training run to import. The session covers the exams before and after it too."""

    name: str
    session_minutes: float | None = Field(default=None, ge=0)
    session_cost_usd: float | None = Field(default=None, ge=0)


class RunDetail(NewRun):
    """One training run, with the exam score of the same model before and after it."""

    before: Score | None
    after: Score | None


class NewAnswer(Measured):
    """One model's answer to one exam case."""

    case: int = Field(ge=0)  # the case's place in the exam
    output: str
    # None when the answers were not marked one by one.
    is_right: bool | None = None
    why: str = ""


class NewResult(Score):
    """One model's score and answers to import. run names the training run it belongs to."""

    run: str = ""
    answers: list[NewAnswer]


class NewCase(StrictModel):
    """One exam question with its answer key."""

    input: str
    answer_key: JsonValue


class NewExam(StrictModel):
    """A locked exam and everyone who took it."""

    description: str
    # What this exam can't prove, in plain words. Shown beside every verdict.
    limits: list[str]
    locked_at: datetime
    # The model that marked the answers. Empty when they were scored against an answer key.
    graded_by: str = ""
    cases: list[NewCase]
    results: list[NewResult]


class JobImport(StrictModel):
    """Everything about one finished job, loaded into a workspace in one go."""

    name: str
    description: str
    calls: list[NewCall]
    train: list[ChatExample]
    validation: list[ChatExample]
    runs: list[NewRun]
    exam: NewExam


class ResultRow(Score):
    """One line of the comparison."""

    before_training: bool
    # None for today's model, which is what the others are measured against.
    close_enough: bool | None


class Choice(StrEnum):
    """What a team should do about one job."""

    SWITCH = "switch now"
    TRAIN = "train one"
    STAY = "stay"
    NOT_YET = "not enough evidence"


class Verdict(StrictModel):
    """The answer for one job, the model it is about, and why."""

    choice: Choice
    label: str | None = None
    reason: str


class Comparison(StrictModel):
    """Everything on the comparison page."""

    exam_id: UUID
    description: str
    limits: list[str]
    locked_at: datetime
    graded_by: str
    cases: int
    max_score_drop: float
    # None until someone says how often the job runs.
    calls_per_month: int | None
    # One rented GPU that is always on, for a model the customer runs.
    gpu_usd_per_month: float
    verdict: Verdict
    results: list[ResultRow]


class CaseSummary(StrictModel):
    """One exam question in the list."""

    id: UUID
    position: int
    preview: str


class CaseAnswer(Measured):
    """One model's answer to the open exam question."""

    label: str
    output: str
    is_right: bool | None
    why: str


class CaseDetail(StrictModel):
    """One exam question, its answer key, and every model's answer."""

    input: str
    answer_key: JsonValue
    answers: list[CaseAnswer]
