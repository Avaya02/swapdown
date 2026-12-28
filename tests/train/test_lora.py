"""Only the parts of training that run without a GPU."""

from pathlib import Path

from understudy.config import TrainingSettings
from understudy.schemas import TrainingLog
from understudy.train.lora import save_log


def test_the_training_curve_is_saved_with_its_settings_and_cost(tmp_path: Path) -> None:
    settings = TrainingSettings(output_dir=tmp_path / "student", gpu_usd_per_hour=2.0)
    points = [{"step": 10, "loss": 0.5}, {"step": 20, "eval_loss": 0.2}]
    path = save_log(settings, (90, 10), points, seconds=1800)
    log = TrainingLog.model_validate_json(path.read_text(encoding="utf-8"))
    assert path == tmp_path / "student" / "training.json"
    assert log.points == points
    assert (log.train_examples, log.validation_examples) == (90, 10)
    assert log.settings["epochs"] == settings.epochs
    assert (log.minutes, log.cost_usd) == (30, 1.0)
