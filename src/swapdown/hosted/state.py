"""What every route of the hosted app shares, and who a request comes from."""

import hmac
import threading
from dataclasses import dataclass, field
from ipaddress import ip_network
from typing import Annotated

from fastapi import Depends, HTTPException, Request, Response

from swapdown.config import Config
from swapdown.hosted.accounts import find_account
from swapdown.hosted.clean import FindNames
from swapdown.hosted.comparer import Comparer
from swapdown.hosted.database import Database
from swapdown.hosted.google import GoogleLogin
from swapdown.hosted.schemas import Account
from swapdown.models.base import ModelClient
from swapdown.router.demo import RateLimiter

SESSION_COOKIE = "swapdown_session"
# Set by the website when it passes a request on (web/src/proxy.ts).
SECRET_HEADER = "x-swapdown-proxy"
VISITOR_HEADER = "x-swapdown-visitor"
# Finding names is slow, so past this many calls at once a sender is asked to come back.
CALLS_AT_ONCE = 8


@dataclass
class HostedState:
    """Settings, connections and limiters. Only a server on the internet has a proxy_secret."""

    config: Config
    database: Database
    find_names: FindNames
    proxy_secret: str
    email_limiter: RateLimiter
    visitor_limiter: RateLimiter
    call_limiter: RateLimiter
    label_limiter: RateLimiter
    # None when Google login is not set up.
    google: GoogleLogin | None = None
    # None when there is no key for the model that labels jobs.
    job_reader: ModelClient | None = None
    # None when a key is missing for one of the models a comparison asks.
    comparer: Comparer | None = None
    room: threading.Semaphore = field(default_factory=lambda: threading.Semaphore(CALLS_AT_ONCE))


def hosted_state(request: Request) -> HostedState:
    """The state create_app attached to the server."""
    return request.app.state.hosted


def from_our_pages(request: Request, response: Response) -> None:
    """Refuse a request that did not come through our own website. Nothing here may be cached."""
    response.headers["Cache-Control"] = "private, no-store"
    expected = hosted_state(request).proxy_secret
    given = request.headers.get(SECRET_HEADER, "")
    if expected and not hmac.compare_digest(given.encode(), expected.encode()):
        raise HTTPException(403, "Open the app on its website.")
    # A browser says which site a request started on. Another site may not change anything here.
    started_on = request.headers.get("sec-fetch-site", "same-origin")
    if request.method not in ("GET", "HEAD") and started_on != "same-origin":
        raise HTTPException(403, "This request came from another site.")


def visitor(request: Request) -> str:
    """Who is asking, for limits. One home gets a whole IPv6 block, so the block is one visitor."""
    address = request.client.host if request.client else ""
    if hosted_state(request).proxy_secret:
        address = request.headers.get(VISITOR_HEADER, "")
    try:
        return str(ip_network(f"{address}/64" if ":" in address else address, strict=False))
    except ValueError:
        return "unknown"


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
