"""Data shapes of the hosted app: accounts, calls, jobs and training examples."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from swapdown.hosted.label_schemas import JobLabel
from swapdown.schemas import StrictModel, new_trace_id, utc_now

Split = Literal["train", "validation"]


class Account(StrictModel):
    """The signed-in person and their workspace."""

    email: str
    workspace_id: UUID
    workspace_name: str
    # False for someone who only signs in with Google.
    has_password: bool


class LoginRequest(StrictModel):
    """What the login page sends."""

    email: str = Field(max_length=200)
    password: str = Field(max_length=200)


class SignUpRequest(StrictModel):
    """What the sign-up page sends."""

    email: str = Field(max_length=200, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=12, max_length=200)
    workspace_name: str = Field(min_length=1, max_length=60, pattern=r"\S")


class SignInOptions(StrictModel):
    """Which ways of signing in this server has set up."""

    google: bool


class GooglePerson(BaseModel):
    """Who Google says someone is. sub is Google's id for them, which never changes."""

    sub: str = Field(min_length=1)
    email: str = Field(min_length=3, max_length=200)
    email_verified: bool
    name: str = ""


class PasswordChange(StrictModel):
    """What the account page sends."""

    current: str = Field(max_length=200)
    new: str = Field(min_length=12, max_length=200)


class KeyInfo(StrictModel):
    """A workspace's key, without the key."""

    last_four: str
    created_at: datetime
    last_used_at: datetime | None


class ConnectInfo(StrictModel):
    """Where to send copies of calls, and the workspace's key if it has one."""

    address: str
    key: KeyInfo | None
    # When the newest copy arrived. None until the first one does.
    last_call_at: datetime | None
    # Calls sent with the key are deleted after this many days.
    keep_days: int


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
    # The calls of one agent run share it.
    run_id: str | None = None
    called_at: datetime = Field(default_factory=utc_now)
    model: str
    input: str
    output: str
    input_tokens: int | None = Field(default=None, ge=0)
    output_tokens: int | None = Field(default=None, ge=0)
    metadata: dict[str, str] = Field(default_factory=dict)


class DeletedCalls(StrictModel):
    """How many calls were just deleted."""

    deleted: int


class SavedCall(StrictModel):
    """The reply to a received call. Sending the same trace_id again saves nothing new."""

    trace_id: str
    is_new: bool


class CallDetail(NewCall):
    """One call in full."""

    id: UUID
    source: Literal["imported", "received"]
    job_name: str | None


class TraceDetail(StrictModel):
    """Every call of one trace, in the order they were made."""

    calls: list[CallDetail]


class TraceFilter(StrictModel):
    """Which traces to list. An empty value matches all of them."""

    model: str = ""
    search: str = ""
    job_id: UUID | None = None
    page: int = 0


class TraceSummary(StrictModel):
    """One row of the traces page. Its id is that of the trace's first call."""

    id: UUID
    started_at: datetime
    calls: int
    models: list[str]
    jobs: list[str]
    latency_ms: int | None
    cost_usd: float | None
    preview: str


class TraceTotals(StrictModel):
    """All matching traces together, and how many of their calls were measured."""

    traces: int
    calls: int
    mean_latency_ms: float | None
    timed_calls: int
    cost_usd: float | None
    priced_calls: int


class ModelCount(StrictModel):
    """How many calls one model answered."""

    model: str
    calls: int


class TracePage(StrictModel):
    """One page of traces, newest first."""

    totals: TraceTotals
    traces: list[TraceSummary]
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
    # None until someone agrees to have its calls read.
    label: JobLabel | None


class ExampleSummary(StrictModel):
    """One row of the training data page."""

    id: UUID
    position: int
    preview: str


class ExamplePage(StrictModel):
    """One page of training examples."""

    total: int
    examples: list[ExampleSummary]
