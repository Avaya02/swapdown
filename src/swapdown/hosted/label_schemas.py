"""Data shapes of a job's label: what the model is sent, and the form it must fill in."""

from datetime import datetime
from enum import StrEnum

from pydantic import Field

from swapdown.schemas import StrictModel

LONGEST_ANSWER = 400


class Label(StrEnum):
    """Whether a cheaper model is worth testing on a job. Only a test proves anything."""

    WORTH_TESTING = "worth testing"
    MAYBE = "maybe"
    KEEP = "keep the big model"


class JobFacts(StrictModel):
    """What our own code counted over all of a job's calls."""

    calls: int = Field(ge=0)
    calls_with_tools: int = Field(ge=0)
    calls_that_continue_a_chat: int = Field(ge=0)
    different_answers: int = Field(ge=0)
    # None when the cost of some calls was not sent.
    total_cost_usd: float | None = Field(default=None, ge=0)


class SampleCall(StrictModel):
    """One of the job's calls, without the instructions they share."""

    question: str
    answer: str


class JobToRead(StrictModel):
    """Everything the model is sent about one job."""

    name: str
    facts: JobFacts
    instructions: str
    samples: list[SampleCall]


class LabelReply(StrictModel):
    """The form the model fills in. Anything else it sends is rejected."""

    what_it_does: str = Field(min_length=1, max_length=LONGEST_ANSWER)
    reason: str = Field(min_length=1, max_length=LONGEST_ANSWER)
    label: Label
    how_to_check: str = Field(max_length=LONGEST_ANSWER)


class JobLabel(LabelReply):
    """A saved label, with who read the calls and how many."""

    read_by: str
    calls_read: int
    labelled_at: datetime


class LabelOptions(StrictModel):
    """Whether this server can label jobs, and what it would send to whom."""

    # The model that reads the calls. None when this server has no key for one.
    reader: str | None
    min_calls: int
    samples: int


class LabelCase(JobToRead):
    """A made-up job whose right label a person wrote down first."""

    right_label: Label


class CheckedCase(StrictModel):
    """The model's label for one made-up job, beside the right one."""

    name: str
    right_label: Label
    # None when the reply was rejected.
    given_label: Label | None
    reason: str


class LabelCheck(StrictModel):
    """One run of the label check, as saved in runs/label-checks/."""

    checked_at: datetime
    model_id: str
    pass_mark: float
    right: int
    cost_usd: float
    cases: list[CheckedCase]

    @property
    def passed(self) -> bool:
        """Whether enough of the labels were right."""
        return self.right >= self.pass_mark * len(self.cases)
