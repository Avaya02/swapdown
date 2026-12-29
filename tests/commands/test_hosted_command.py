import pytest
from typer.testing import CliRunner

from swapdown.cli import app
from swapdown.commands import hosted

runner = CliRunner()


def test_invite_needs_an_email() -> None:
    result = runner.invoke(app, ["invite", "asha", "--workspace", "Team"])
    assert result.exit_code == 1
    assert "not an email" in result.output


def test_a_missing_database_says_how_to_make_one(monkeypatch: pytest.MonkeyPatch) -> None:
    address = "postgresql://localhost:1/nothing"
    monkeypatch.setattr(hosted, "get_secret", lambda name: address)
    result = runner.invoke(app, ["invite", "asha@team.com", "--workspace", "Team"])
    assert result.exit_code == 1
    assert "createdb swapdown_app" in result.output
