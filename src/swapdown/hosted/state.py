"""What every route of the hosted app shares, and the check that someone is signed in."""

from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, HTTPException, Request

from swapdown.config import Config
from swapdown.hosted.accounts import find_account
from swapdown.hosted.database import Database
from swapdown.hosted.schemas import Account
from swapdown.router.demo import RateLimiter

SESSION_COOKIE = "swapdown_session"


@dataclass
class HostedState:
    """Settings, connections and the login limiter."""

    config: Config
    database: Database
    login_limiter: RateLimiter


def hosted_state(request: Request) -> HostedState:
    """The state create_app attached to the server."""
    return request.app.state.hosted


def signed_in(request: Request) -> Account:
    """The person behind this request, or a 401."""
    token = request.cookies.get(SESSION_COOKIE, "")
    with hosted_state(request).database.accounts.connection() as connection:
        account = find_account(connection, token)
    if account is None:
        raise HTTPException(401, "Please sign in.")
    return account


# A route that takes these gets them filled in by FastAPI before it runs.
State = Annotated[HostedState, Depends(hosted_state)]
SignedIn = Annotated[Account, Depends(signed_in)]
