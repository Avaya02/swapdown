"""A made-up finished job, small enough to check by hand."""

from datetime import UTC, datetime
from uuid import UUID

from swapdown.hosted.accounts import invite
from swapdown.hosted.database import Database, enter_workspace
from swapdown.hosted.exam_schemas import (
    JobImport,
    Kind,
    NewAnswer,
    NewCase,
    NewExam,
    NewResult,
    NewRun,
)
from swapdown.hosted.importer import import_job
from swapdown.hosted.schemas import NewCall
from swapdown.schemas import ChatExample, ChatMessage

LOCKED = datetime(2026, 1, 1, tzinfo=UTC)


def make_example(question: str) -> ChatExample:
    messages = [
        ChatMessage(role="system", content="Sort the ticket."),
        ChatMessage(role="user", content=question),
        ChatMessage(role="assistant", content="billing"),
    ]
    return ChatExample(messages=messages)


def make_result(label: str, kind: Kind, score: float, **fields: object) -> NewResult:
    answers = [
        NewAnswer(case=0, output="billing", latency_ms=100, cost_usd=0.001),
        NewAnswer(case=1, output="refund", latency_ms=300, cost_usd=0.003),
    ]
    values = {"label": label, "kind": kind, "score": score, "answers": answers}
    return NewResult.model_validate(values | {"low": 0.1, "high": 0.99} | fields)


def make_job(name: str = "Ticket sorting") -> JobImport:
    run = NewRun(
        name="Small",
        base_model="tiny-1b",
        train_examples=2,
        validation_examples=1,
        settings={"epochs": 2},
        points=[{"step": 10, "loss": 0.5}, {"step": 20, "eval_loss": 0.4}],
        minutes=3,
        cost_usd=0.1,
    )
    results = [
        make_result("Big", Kind.CURRENT, 0.9),
        make_result("Tiny before", Kind.READY_MADE, 0.2, gap_low=-0.8, gap_high=-0.6, run="Small"),
        make_result("Tiny after", Kind.TRAINED, 0.88, gap_low=-0.07, gap_high=0.02, run="Small"),
    ]
    exam = NewExam(
        description="Made-up tickets.",
        limits=["Only two cases."],
        locked_at=LOCKED,
        cases=[
            NewCase(input="Where is my refund?", answer_key="refund"),
            NewCase(input="Charged twice", answer_key="billing"),
        ],
        results=results,
    )
    return JobImport(
        name=name,
        description="Which team should answer a ticket.",
        calls=[
            NewCall(trace_id="a", model="big", input="Charged twice", output="billing"),
            NewCall(trace_id="b", model="other", input="50% off?", output="sales", cost_usd=0.0),
        ],
        train=[make_example("first"), make_example("second")],
        validation=[make_example("third")],
        runs=[run],
        exam=exam,
    )


def find_asha(text: str) -> set[str]:
    """Stands in for the model that finds people's names."""
    return {"Asha Rao"} if "Asha Rao" in text else set()


def add_workspace(database: Database, name: str) -> UUID:
    """A new workspace with one person in it: you@<name>."""
    with database.accounts.connection() as connection:
        invite(connection, f"you@{name}", name)
        row = connection.execute("SELECT id FROM workspaces WHERE name = %s", [name]).fetchone()
    return row["id"]


def add_job(database: Database, workspace_id: UUID, job: JobImport) -> UUID:
    with database.workspaces.connection() as connection:
        enter_workspace(connection, workspace_id)
        return import_job(connection, job, find_asha)
