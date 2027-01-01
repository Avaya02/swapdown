import json
from pathlib import Path

import pytest
from typer.testing import CliRunner

from swapdown.cli import app
from swapdown.commands import label_check
from swapdown.config import Config, ModelSettings, PipelineSettings
from swapdown.models.base import ModelResponse


class AlwaysMaybe:
    name = "job-reader"

    def complete(self, system_prompt: str, user_prompt: str) -> ModelResponse:
        reply = {"what_it_does": "x", "reason": "y", "label": "maybe", "how_to_check": ""}
        return ModelResponse(json.dumps(reply), 10, 10, 5, 0.0)


@pytest.mark.parametrize(("pass_mark", "exit_code"), [(0.0, 0), (0.8, 1)])
def test_the_result_is_saved_and_judged_by_the_pass_mark(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, pass_mark: float, exit_code: int
) -> None:
    reader = ModelSettings(provider="gemini", model_id="tiny")
    config = Config(models={"job-reader": reader}, pipeline=PipelineSettings(runs_dir=tmp_path))
    config.hosted.label_pass_mark = pass_mark
    monkeypatch.setattr(label_check, "load_config", lambda: config)
    monkeypatch.setattr(label_check, "client_or_stop", lambda config, name: AlwaysMaybe())
    result = CliRunner().invoke(app, ["label-check"])
    assert result.exit_code == exit_code
    [saved] = (tmp_path / "label-checks").glob("*.json")
    assert json.loads(saved.read_text())["right"] == 6
