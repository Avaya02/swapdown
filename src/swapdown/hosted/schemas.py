"""Data shapes of the hosted app: what is imported, received, and sent to its pages."""

from datetime import datetime
from enum import StrEnum
from typing import Literal
from uuid import UUID

from pydantic import Field, JsonValue

from swapdown.schemas import ChatExample, StrictModel, TrainingLog, new_trace_id, utc_now

Split = Literal["train", "validation"]


class Account(StrictModel):
    """The signed-in person and their workspace."""

    email: str
    workspace_id: UUID
    workspace_name: str


class LoginRequest(StrictModel):
    """What the login page sends."""

    email: str = Field(max_length=200)
    password: str = Field(max_length=200)


class KeyInfo(StrictModel):
    """A workspace's key, without the key."""

    last_four: str
    created_at: datetime
    last_used_at: datetime | None


class NewKey(StrictModel):
    """A key that was just made. This is the only time it is shown."""

    key: str


class Measured(StrictModel):
    """What one answer took. None means nobody measured it, which is not the same as zero."""

    latency_ms: int | None = Field(default=None, ge=0)
    cost_usd: float | None = Field(default=None, ge=0)


class NewCall(Measured):
    """One model call to save."""

    trace_id: str = Field(default_factory=new_trace_id)
    called_at: datetime = Field(default_factory=utc_now)
    model: str
    input: str
    output: str
    input_tokens: int | None = Field(default=None, ge=0)
    output_tokens: int | None = Field(default=None, ge=0)
    metadata: dict[str, str] = Field(default_factory=dict)


class SavedCall(StrictModel):
    """The reply to a received call. Sending the same trace_id again saves nothing new."""

    trace_id: str
    is_new: bool


class CallSummary(StrictModel):
    """One row of the calls page."""

    id: UUID
    called_at: datetime
    source: Literal["imported", "received"]
    job_name: str | None
    model: str
    preview: str


class CallDetail(NewCall):
    """One call in full."""

    id: UUID
    source: Literal["imported", "received"]
    job_name: str | None


class ModelCount(StrictModel):
    """How many calls one model answered."""

    model: str
    calls: int


class CallPage(StrictModel):
    """One page of calls, newest first."""

    total: int
    calls: list[CallSummary]
    models: list[ModelCount]


class JobSummary(StrictModel):
    """One job, and how much the workspace holds for it."""

    id: UUID
    name: str
    description: str
    calls: int
    train_examples: int
    validation_examples: int
    training_runs: int
    exam_cases: int


class ExampleSummary(StrictModel):
    """One row of the training data page."""

    id: UUID
    position: int
    preview: str


class ExamplePage(StrictModel):
    """One page of training examples."""

    total: int
    examples: list[ExampleSummary]


class NewRun(TrainingLog):
    """One training run to import. The session covers the exams before and after it too."""

    name: str
    session_minutes: float | None = Field(default=None, ge=0)
    session_cost_usd: float | None = Field(default=None, ge=0)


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
    note: str = ""


class RunDetail(NewRun):
    """One training run, with the exam score of the same model before and after it."""

    before: Score | None
    after: Score | None


class NewAnswer(Measured):
    """One model's answer to one exam case."""

    case: int = Field(ge=0)  # the case's place in the exam
    output: str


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
    """One line of the comparison: the score, and what the answers took on average."""

    before_training: bool
    mean_latency_ms: float | None
    cost_per_thousand: float | None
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
    cases: int
    max_score_drop: float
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


class CaseDetail(StrictModel):
    """One exam question, its answer key, and every model's answer."""

    input: str
    answer_key: JsonValue
    answers: list[CaseAnswer]
