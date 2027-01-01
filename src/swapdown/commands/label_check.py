"""The label-check command: is the model that labels hosted jobs right often enough?"""

import typer

from swapdown.commands.shared import client_or_stop, console
from swapdown.config import load_config
from swapdown.hosted.label_check import check_labels, load_cases
from swapdown.hosted.label_schemas import CheckedCase
from swapdown.paths import label_checks_dir


def print_case(case: CheckedCase) -> None:
    """One line per job: the given label, and the right one when they differ."""
    given = case.given_label or "no usable answer"
    is_right = case.given_label == case.right_label
    outcome = "right" if is_right else f"WRONG, should be {case.right_label}"
    console.print(f"{case.name}: {given} ({outcome}). {case.reason}", markup=False)


def label_check_command() -> None:
    """Have the model label made-up jobs, and count how many it gets right."""
    config = load_config()
    name = config.hosted.label_model
    client = client_or_stop(config, name)
    cases = load_cases()
    model_id = config.get_model(name).model_id
    result = check_labels(client, model_id, cases, config.hosted.label_pass_mark, print_case)
    path = label_checks_dir(config) / f"{result.checked_at:%Y-%m-%d-%H%M%S}.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(result.model_dump_json(indent=2), encoding="utf-8")
    console.print(
        f"{model_id} labelled {result.right} of {len(cases)} made-up jobs right, and needs "
        f"{result.pass_mark:.0%}: {'passed' if result.passed else 'failed'}. "
        f"Cost ${result.cost_usd:.4f}. Wrote {path}."
    )
    if not result.passed:
        raise typer.Exit(1)
