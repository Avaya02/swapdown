"""Commands for the hosted app: app runs its server, invite lets someone in."""

import threading
from typing import Annotated

import typer
import uvicorn
from psycopg import OperationalError

from swapdown.commands.shared import console, stop
from swapdown.config import Config, ConfigError, get_secret, load_config
from swapdown.hosted.accounts import AccountError, invite
from swapdown.hosted.app import create_app
from swapdown.hosted.clean import FindNames
from swapdown.hosted.compare_store import close_lost_runs
from swapdown.hosted.comparer import Comparer, build_comparer
from swapdown.hosted.database import Database, migrate
from swapdown.hosted.deletion import keep_deleting
from swapdown.hosted.google import GoogleLogin
from swapdown.hosted.names import load_name_finder
from swapdown.models.base import ModelClient
from swapdown.models.factory import build_client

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


def open_name_finder(config: Config) -> FindNames:
    """Load the model that finds people's names, or stop: calls are never saved without it."""
    hosted = config.hosted
    try:
        return load_name_finder(
            hosted.name_model, hosted.name_model_revision, hosted.name_threshold
        )
    except ImportError:
        stop("The name finder is not installed.", "Run: uv sync --group names")


def open_google(site_address: str) -> GoogleLogin | None:
    """Google login, or None when its two settings are not filled in."""
    try:
        client_id = get_secret("GOOGLE_CLIENT_ID")
        client_secret = get_secret("GOOGLE_CLIENT_SECRET")
    except ConfigError:
        return None
    return GoogleLogin(client_id, client_secret, site_address.rstrip("/"))


def open_job_reader(config: Config) -> ModelClient | None:
    """The model that labels jobs, or None when its key is not filled in."""
    try:
        return build_client(config.hosted.label_model, config)
    except ConfigError as error:
        console.print(f"Job labels: off. {error}", markup=False)
        return None


def open_comparer(config: Config) -> Comparer | None:
    """The models behind "Compare models", or None when one of their keys is not filled in."""
    try:
        return build_comparer(config)
    except ConfigError as error:
        console.print(f"Comparing models: off. {error}", markup=False)
        return None


def app_command(
    port: int = 8100,
    public_address: Annotated[
        str, typer.Option(help="Its https address on the internet. Without it: this computer only")
    ] = "",
    site_address: Annotated[
        str, typer.Option(help="The website people sign in on; Google sends them back there")
    ] = "http://localhost:3000",
) -> None:
    """Start the hosted app's server."""
    config = load_config()
    proxy_secret = ""
    if public_address:
        config.hosted.receive_url = f"{public_address.rstrip('/')}/v1/calls"
        try:
            proxy_secret = get_secret("SWAPDOWN_PROXY_SECRET")
        except ConfigError as error:
            stop(str(error))
    find_names = open_name_finder(config)
    database = open_database()
    close_lost_runs(database)
    stopped = threading.Event()
    deleting = (database, config.hosted.keep_days, stopped)
    threading.Thread(target=keep_deleting, args=deleting, daemon=True).start()
    google = open_google(site_address)
    console.print(f"Google login: {'on' if google else 'off, no GOOGLE_CLIENT_ID'}.")
    job_reader = open_job_reader(config)
    comparer = open_comparer(config)
    console.print(f"Serving the app's API on {public_address or f'http://localhost:{port}'}.")
    try:
        uvicorn.run(
            create_app(config, database, find_names, proxy_secret, google, job_reader, comparer),
            host="0.0.0.0" if public_address else "127.0.0.1",
            port=port,
            # Addresses hold what people searched for in their calls, so they are not logged.
            access_log=not public_address,
        )
    finally:
        stopped.set()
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
