"""An exam for the model that labels jobs: made-up jobs, with the right labels written first."""

from collections.abc import Callable
from pathlib import Path

from pydantic import TypeAdapter

from swapdown.hosted.label import ask_for_label
from swapdown.hosted.label_schemas import CheckedCase, JobToRead, LabelCase, LabelCheck
from swapdown.models.base import ModelClient, ModelError
from swapdown.schemas import utc_now

CASES_PATH = Path(__file__).parent / "label_cases.json"


def load_cases(path: Path = CASES_PATH) -> list[LabelCase]:
    """The made-up jobs."""
    return TypeAdapter(list[LabelCase]).validate_json(path.read_bytes())


def check_labels(
    client: ModelClient,
    model_id: str,
    cases: list[LabelCase],
    pass_mark: float,
    on_checked: Callable[[CheckedCase], None],
) -> LabelCheck:
    """Have the model label every case and count the right ones. A rejected reply is wrong."""
    checked = []
    cost_usd = 0.0
    for case in cases:
        # The model never sees the right label.
        job = JobToRead.model_validate(case.model_dump(exclude={"right_label"}))
        given_label = None
        try:
            reply, cost = ask_for_label(client, job)
            given_label, reason = reply.label, reply.reason
            cost_usd += cost
        except ModelError as error:
            reason = str(error)
        result = CheckedCase(
            name=case.name, right_label=case.right_label, given_label=given_label, reason=reason
        )
        checked.append(result)
        on_checked(result)
    return LabelCheck(
        checked_at=utc_now(),
        model_id=model_id,
        pass_mark=pass_mark,
        right=sum(case.given_label == case.right_label for case in checked),
        cost_usd=cost_usd,
        cases=checked,
    )
