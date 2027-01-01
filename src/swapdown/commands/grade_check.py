"""The grade-check command: does the model that marks answers mark them right often enough?"""

import typer

from swapdown.commands.shared import client_or_stop, console
from swapdown.config import load_config
from swapdown.hosted.grade_check import check_grader, load_cases
from swapdown.paths import grade_checks_dir


def grade_check_command() -> None:
    """Have the grader mark made-up answers, and count how many marks are right."""
    config = load_config()
    name = config.hosted.grade_model
    client = client_or_stop(config, name)
    model_id = config.get_model(name).model_id
    result = check_grader(client, model_id, load_cases(), config.hosted.grade_pass_mark)
    for mistake in result.mistakes:
        should_be = "right" if mistake.should_be_right else "wrong"
        console.print(
            f"{mistake.name}: {mistake.answer!r} is {should_be}. The grader: {mistake.why}",
            markup=False,
        )
    path = grade_checks_dir(config) / f"{result.checked_at:%Y-%m-%d-%H%M%S}.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(result.model_dump_json(indent=2), encoding="utf-8")
    console.print(
        f"{model_id} marked {result.right} of {result.answers} made-up answers right, and needs "
        f"{result.pass_mark:.0%}: {'passed' if result.passed else 'failed'}. "
        f"Cost ${result.cost_usd:.4f}. Wrote {path}."
    )
    if not result.passed:
        raise typer.Exit(1)
