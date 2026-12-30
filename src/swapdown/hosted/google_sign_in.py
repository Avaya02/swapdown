"""Routes for "Continue with Google": one sends people there, the other lets them in."""

import hmac
import secrets

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import RedirectResponse

from swapdown.hosted.accounts import AccountError, start_session
from swapdown.hosted.google import GoogleError, GoogleLogin
from swapdown.hosted.schemas import GooglePerson
from swapdown.hosted.sign_in import remember
from swapdown.hosted.sign_up import add_user, find_google_user, is_sign_up_full
from swapdown.hosted.state import HostedState, State, visitor

routes = APIRouter(prefix="/app-api/google")
# Proves that whoever comes back from Google is the one we sent.
TRIP_COOKIE = "swapdown_google"
TRIP_SECONDS = 600


class SignInProblem(Exception):
    """Raised with the code the login page turns into a sentence."""


def google_login(state: HostedState) -> GoogleLogin:
    """Google's settings, or a 404 when this server has none."""
    if state.google is None:
        raise HTTPException(404, "Google login is not set up.")
    return state.google


@routes.get("")
def go_to_google(state: State) -> RedirectResponse:
    """Send someone to Google to pick an account."""
    google = google_login(state)
    trip, verifier = secrets.token_urlsafe(32), secrets.token_urlsafe(48)
    response = RedirectResponse(google.sign_in_url(trip, verifier), 303)
    response.set_cookie(
        TRIP_COOKIE,
        f"{trip}.{verifier}",
        max_age=TRIP_SECONDS,
        path=routes.prefix,
        httponly=True,
        # Not strict: the browser has to send it when it arrives from Google's page.
        samesite="lax",
        secure=bool(state.proxy_secret),
    )
    return response


@routes.get("/callback")
def back_from_google(
    request: Request, state: State, code: str = "", error: str = ""
) -> RedirectResponse:
    """Let in whoever Google says came back, or return them to the login page with the reason."""
    google = google_login(state)
    try:
        if error or not code:
            raise SignInProblem("cancelled")
        if not state.visitor_limiter.allow(visitor(request)):
            raise SignInProblem("busy")
        person = google.who_is(code, check_trip(request))
        token = let_in(state, person)
    except SignInProblem as problem:
        response = RedirectResponse(f"{google.site_url}/login?problem={problem}", 303)
    except GoogleError:
        response = RedirectResponse(f"{google.site_url}/login?problem=google", 303)
    except AccountError:
        response = RedirectResponse(f"{google.site_url}/login?problem=password", 303)
    else:
        response = RedirectResponse(f"{google.site_url}/app", 303)
        remember(response, state, token)
    response.delete_cookie(TRIP_COOKIE, path=routes.prefix)
    return response


def check_trip(request: Request) -> str:
    """The secret this browser left with. Stops a link from signing you in as someone else."""
    trip, _, verifier = request.cookies.get(TRIP_COOKIE, "").partition(".")
    given = request.query_params.get("state", "")
    if not trip or not hmac.compare_digest(trip.encode(), given.encode()):
        raise SignInProblem("google")
    return verifier


def let_in(state: HostedState, person: GooglePerson) -> str:
    """Sign this person in, with a new workspace when they are new, and return their token."""
    hosted = state.config.hosted
    with state.database.accounts.connection() as connection:
        user_id = find_google_user(connection, person)
        if user_id is None:
            if is_sign_up_full(connection, hosted.sign_ups_per_day):
                raise SignInProblem("full")
            owner = person.name.strip() or person.email.partition("@")[0]
            workspace_name = f"{owner[:40]}'s workspace"
            user_id = add_user(connection, person.email, workspace_name, google_id=person.sub)
        return start_session(connection, user_id, hosted.session_days)
