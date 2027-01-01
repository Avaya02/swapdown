"""Who may come in: invitations, passwords, sessions, and the key that sends calls."""

import hashlib
import secrets
from datetime import timedelta
from uuid import UUID

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from psycopg import Connection
from psycopg.rows import DictRow

from swapdown.hosted.schemas import Account, KeyInfo, NewKey

KEY_PREFIX = "swd_"
hasher = PasswordHasher()
# Checked when an email is unknown, so a wrong email takes as long as a wrong password.
NOBODYS_HASH = hasher.hash(secrets.token_urlsafe())


class AccountError(Exception):
    """Raised when an invitation can't be made."""


def fingerprint(secret: str) -> str:
    """The hash stored in place of a session token or key. Both are long and random."""
    return hashlib.sha256(secret.encode("utf-8")).hexdigest()


def invite(connection: Connection[DictRow], email: str, workspace_name: str) -> str:
    """Let someone into a workspace, made here if it is new. Returns their password.

    Inviting the same person again gives a new password and signs them out everywhere.
    """
    connection.execute(
        "INSERT INTO workspaces (name) VALUES (%s) ON CONFLICT DO NOTHING", [workspace_name]
    )
    password = secrets.token_urlsafe(12)
    user = connection.execute(
        """
        INSERT INTO users (workspace_id, email, password_hash)
        SELECT id, %s, %s FROM workspaces WHERE name = %s AND is_invited
        ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash
            WHERE users.workspace_id = excluded.workspace_id
        RETURNING id
        """,
        [email.strip().lower(), hasher.hash(password), workspace_name],
    ).fetchone()
    if user is None:
        raise AccountError(f"{email} already belongs to another workspace. Use another email.")
    connection.execute("DELETE FROM sessions WHERE user_id = %s", [user["id"]])
    return password


def check_password(connection: Connection[DictRow], email: str, password: str) -> UUID | None:
    """The user this email and password belong to, or None when either is wrong."""
    user = connection.execute(
        "SELECT id, password_hash FROM users WHERE email = %s", [email.strip().lower()]
    ).fetchone()
    try:
        # Someone who only uses Google has no password, so nothing they type can match.
        hasher.verify((user and user["password_hash"]) or NOBODYS_HASH, password)
    except VerifyMismatchError:
        return None
    return user["id"] if user else None


def log_in(connection: Connection[DictRow], email: str, password: str, days: int) -> str | None:
    """Check a password and return a new session token, or None when it is wrong."""
    user_id = check_password(connection, email, password)
    return start_session(connection, user_id, days) if user_id else None


def start_session(connection: Connection[DictRow], user_id: UUID, days: int) -> str:
    """Sign someone in and return their new session token."""
    token = secrets.token_urlsafe(32)
    connection.execute("DELETE FROM sessions WHERE expires_at < now()")
    connection.execute(
        "INSERT INTO sessions VALUES (%s, %s, now() + %s)",
        [fingerprint(token), user_id, timedelta(days=days)],
    )
    return token


def change_password(
    connection: Connection[DictRow], email: str, current: str, new: str, token: str
) -> bool:
    """Set a new password and sign out every other browser. False when the current one is wrong."""
    user_id = check_password(connection, email, current)
    if user_id is None:
        return False
    connection.execute(
        "UPDATE users SET password_hash = %s WHERE id = %s", [hasher.hash(new), user_id]
    )
    connection.execute(
        "DELETE FROM sessions WHERE user_id = %s AND token_hash <> %s",
        [user_id, fingerprint(token)],
    )
    return True


def find_account(connection: Connection[DictRow], token: str) -> Account | None:
    """Who a session token belongs to, or None when it is unknown or too old."""
    row = connection.execute(
        """
        SELECT users.email, users.password_hash IS NOT NULL AS has_password,
            workspaces.id AS workspace_id, workspaces.name AS workspace_name
        FROM sessions
        JOIN users ON users.id = sessions.user_id
        JOIN workspaces ON workspaces.id = users.workspace_id
        WHERE sessions.token_hash = %s AND sessions.expires_at > now()
        """,
        [fingerprint(token)],
    ).fetchone()
    return Account.model_validate(row) if row else None


def is_invited(connection: Connection[DictRow], workspace_id: UUID) -> bool:
    """Whether we made this workspace by invitation, rather than a stranger by signing up."""
    query = "SELECT is_invited FROM workspaces WHERE id = %s"
    return connection.execute(query, [workspace_id]).fetchone()["is_invited"]


def log_out(connection: Connection[DictRow], token: str) -> None:
    """End one session."""
    connection.execute("DELETE FROM sessions WHERE token_hash = %s", [fingerprint(token)])


def make_key(connection: Connection[DictRow], workspace_id: UUID) -> NewKey:
    """Give a workspace a new key. The old one stops working at once."""
    key = KEY_PREFIX + secrets.token_urlsafe(32)
    connection.execute(
        """
        INSERT INTO api_keys (workspace_id, key_hash, last_four) VALUES (%s, %s, %s)
        ON CONFLICT (workspace_id) DO UPDATE SET key_hash = excluded.key_hash,
            last_four = excluded.last_four, created_at = now(), last_used_at = NULL
        """,
        [workspace_id, fingerprint(key), key[-4:]],
    )
    return NewKey(key=key)


def key_info(connection: Connection[DictRow], workspace_id: UUID) -> KeyInfo | None:
    """What may be shown about a workspace's key: never the key itself."""
    row = connection.execute(
        "SELECT last_four, created_at, last_used_at FROM api_keys WHERE workspace_id = %s",
        [workspace_id],
    ).fetchone()
    return KeyInfo.model_validate(row) if row else None


def workspace_for_key(connection: Connection[DictRow], key: str) -> UUID | None:
    """The workspace a key sends calls to, or None when the key is not valid."""
    row = connection.execute(
        "UPDATE api_keys SET last_used_at = now() WHERE key_hash = %s RETURNING workspace_id",
        [fingerprint(key)],
    ).fetchone()
    return row["workspace_id"] if row else None
