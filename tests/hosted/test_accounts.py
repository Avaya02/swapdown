import pytest

from swapdown.hosted.accounts import (
    AccountError,
    change_password,
    find_account,
    invite,
    key_info,
    log_in,
    log_out,
    make_key,
    workspace_for_key,
)
from swapdown.hosted.database import Database

from .samples import add_workspace


def test_the_right_password_signs_in_and_signing_out_ends_it(database: Database) -> None:
    with database.accounts.connection() as connection:
        password = invite(connection, "Asha@Team.com", "Team")
        assert log_in(connection, "asha@team.com", "wrong", 14) is None
        assert log_in(connection, "nobody@team.com", password, 14) is None
        token = log_in(connection, " ASHA@team.com ", password, 14)
        account = find_account(connection, token)
        assert (account.email, account.workspace_name) == ("asha@team.com", "Team")
        log_out(connection, token)
        assert find_account(connection, token) is None


def test_an_old_session_does_not_count(database: Database) -> None:
    with database.accounts.connection() as connection:
        password = invite(connection, "asha@team.com", "Team")
        token = log_in(connection, "asha@team.com", password, 14)
        connection.execute("UPDATE sessions SET expires_at = now() - interval '1 second'")
        assert find_account(connection, token) is None


def test_only_hashes_are_stored(database: Database) -> None:
    with database.accounts.connection() as connection:
        password = invite(connection, "asha@team.com", "Team")
        token = log_in(connection, "asha@team.com", password, 14)
        user = connection.execute("SELECT * FROM users").fetchone()
        session = connection.execute("SELECT * FROM sessions").fetchone()
        key = make_key(connection, user["workspace_id"]).key
        saved_key = connection.execute("SELECT * FROM api_keys").fetchone()
    assert password not in str(user)
    assert token not in str(session)
    assert key not in str(saved_key)


def test_inviting_again_changes_the_password_and_ends_old_sessions(database: Database) -> None:
    with database.accounts.connection() as connection:
        old = invite(connection, "asha@team.com", "Team")
        token = log_in(connection, "asha@team.com", old, 14)
        new = invite(connection, "asha@team.com", "Team")
        assert find_account(connection, token) is None
        assert log_in(connection, "asha@team.com", old, 14) is None
        assert log_in(connection, "asha@team.com", new, 14)


def test_a_new_password_signs_out_every_other_browser(database: Database) -> None:
    with database.accounts.connection() as connection:
        old = invite(connection, "asha@team.com", "Team")
        here = log_in(connection, "asha@team.com", old, 14)
        elsewhere = log_in(connection, "asha@team.com", old, 14)
        assert change_password(connection, "asha@team.com", old, "a better password", here)
        assert find_account(connection, here)
        assert find_account(connection, elsewhere) is None
        assert log_in(connection, "asha@team.com", old, 14) is None
        assert log_in(connection, "asha@team.com", "a better password", 14)


def test_a_wrong_current_password_changes_nothing(database: Database) -> None:
    with database.accounts.connection() as connection:
        old = invite(connection, "asha@team.com", "Team")
        here = log_in(connection, "asha@team.com", old, 14)
        elsewhere = log_in(connection, "asha@team.com", old, 14)
        assert not change_password(connection, "asha@team.com", "guess", "a better password", here)
        assert find_account(connection, elsewhere)
        assert log_in(connection, "asha@team.com", old, 14)


def test_an_email_cannot_be_moved_to_another_workspace(database: Database) -> None:
    with database.accounts.connection() as connection:
        invite(connection, "asha@team.com", "Team")
        with pytest.raises(AccountError, match="another workspace"):
            invite(connection, "asha@team.com", "Rival")


def test_a_new_key_replaces_the_old_one(database: Database) -> None:
    workspace_id = add_workspace(database, "team")
    with database.accounts.connection() as connection:
        assert key_info(connection, workspace_id) is None
        old = make_key(connection, workspace_id).key
        new = make_key(connection, workspace_id).key
        assert workspace_for_key(connection, old) is None
        assert key_info(connection, workspace_id).last_used_at is None
        assert workspace_for_key(connection, new) == workspace_id
        assert key_info(connection, workspace_id).last_four == new[-4:]
        assert key_info(connection, workspace_id).last_used_at is not None
