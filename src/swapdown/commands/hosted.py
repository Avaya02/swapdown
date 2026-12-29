"""Commands for the hosted app: app runs its server, invite lets someone in."""

from typing import Annotated

import typer
import uvicorn
from psycopg import OperationalError

from swapdown.commands.shared import console, stop
from swapdown.config import ConfigError, get_secret, load_config
from swapdown.hosted.accounts import AccountError, invite
from swapdown.hosted.app import create_app
from swapdown.hosted.database import Database, migrate

DATABASE_HINT = "Is Postgres running? Make the database with: createdb swapdown_app"


def open_database() -> Database:
    """Connect to the app's database and bring its tables up to date, or stop."""
    try:
        url = get_secret("DATABASE_URL")
        # Checked first, because a connection pool would retry for half a minute.
        migrate(url)
    except ConfigError as error:
        stop(str(error))
    except OperationalError as error:
        stop(f"Can't open the app's database: {str(error).strip()}", DATABASE_HINT)
    return Database(url)


def app_command(port: int = 8100) -> None:
    """Start the hosted app's server, on this computer only."""
    config = load_config()
    database = open_database()
    console.print(f"Serving the app's API on http://localhost:{port}. Its pages are in web/.")
    try:
        uvicorn.run(create_app(config, database), host="127.0.0.1", port=port)
    finally:
        database.close()


def invite_command(
    email: Annotated[str, typer.Argument(help="The email they will sign in with")],
    workspace: Annotated[str, typer.Option(help="Their team's workspace; made if it is new")],
) -> None:
    """Let someone into a workspace. Inviting them again gives them a new password."""
    if "@" not in email:
        stop(f"{email} is not an email address.")
    database = open_database()
    try:
        with database.accounts.connection() as connection:
            password = invite(connection, email, workspace)
    except AccountError as error:
        stop(str(error))
    finally:
        database.close()
    # markup=False, because a workspace name may hold [brackets].
    console.print(f"{email} can sign in to {workspace}.", markup=False)
    console.print(f"Password, shown only once: {password}", markup=False)
