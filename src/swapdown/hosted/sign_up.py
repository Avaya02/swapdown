"""New accounts: made with an email and password, or by signing in with Google."""

from uuid import UUID

from psycopg import Connection
from psycopg.rows import DictRow

from swapdown.hosted.accounts import AccountError, hasher
from swapdown.hosted.schemas import GooglePerson, SignUpRequest

HAS_ACCOUNT = "This email already has an account. Log in with your password."


def is_sign_up_full(connection: Connection[DictRow], most: int) -> bool:
    """Whether as many people signed up in the last day as one day allows."""
    row = connection.execute(
        """
        SELECT count(*) AS made FROM workspaces
        WHERE NOT is_invited AND created_at > now() - interval '1 day'
        """
    ).fetchone()
    return row["made"] >= most


def add_user(
    connection: Connection[DictRow],
    email: str,
    workspace_name: str,
    password_hash: str | None = None,
    google_id: str | None = None,
) -> UUID:
    """Make a new workspace with one person in it, or raise when the email is taken."""
    workspace = connection.execute(
        "INSERT INTO workspaces (name, is_invited) VALUES (%s, false) RETURNING id",
        [workspace_name],
    ).fetchone()
    user = connection.execute(
        """
        INSERT INTO users (workspace_id, email, password_hash, google_id) VALUES (%s, %s, %s, %s)
        ON CONFLICT DO NOTHING RETURNING id
        """,
        [workspace["id"], email.strip().lower(), password_hash, google_id],
    ).fetchone()
    if user is None:
        # Raising undoes the new workspace too.
        raise AccountError(HAS_ACCOUNT)
    return user["id"]


def sign_up(connection: Connection[DictRow], body: SignUpRequest) -> UUID:
    """Make an account with a password, and return its user."""
    return add_user(connection, body.email, body.workspace_name, hasher.hash(body.password))


def find_google_user(connection: Connection[DictRow], person: GooglePerson) -> UUID | None:
    """The account this Google login opens, or None when they are new here."""
    known = connection.execute("SELECT id FROM users WHERE google_id = %s", [person.sub]).fetchone()
    if known:
        return known["id"]
    user = connection.execute(
        """
        SELECT users.id, users.google_id, workspaces.is_invited
        FROM users JOIN workspaces ON workspaces.id = users.workspace_id WHERE email = %s
        """,
        [person.email.lower()],
    ).fetchone()
    if user is None:
        return None
    # Nobody checked who signed up with this email, so it may be a stranger waiting for its owner.
    if not user["is_invited"] or user["google_id"]:
        raise AccountError(HAS_ACCOUNT)
    connection.execute("UPDATE users SET google_id = %s WHERE id = %s", [person.sub, user["id"]])
    return user["id"]
