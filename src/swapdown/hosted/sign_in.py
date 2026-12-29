"""Routes for signing in and out, and for the workspace's key."""

from fastapi import APIRouter, HTTPException, Request, Response

from swapdown.hosted import accounts
from swapdown.hosted.schemas import Account, ConnectInfo, LoginRequest, NewKey, PasswordChange
from swapdown.hosted.state import SESSION_COOKIE, SignedIn, State, visitor

routes = APIRouter(prefix="/app-api")
SECONDS_PER_DAY = 86_400


@routes.post("/login", status_code=204)
def login(body: LoginRequest, request: Request, response: Response, state: State) -> None:
    """Check the password and set the session cookie."""
    is_visitor_ok = state.visitor_limiter.allow(visitor(request))
    if not is_visitor_ok or not state.email_limiter.allow(body.email.strip().lower()):
        raise HTTPException(429, "Too many tries. Wait a minute, then try again.")
    days = state.config.hosted.session_days
    with state.database.accounts.connection() as connection:
        token = accounts.log_in(connection, body.email, body.password, days)
    if token is None:
        raise HTTPException(401, "Wrong email or password.")
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=days * SECONDS_PER_DAY,
        # Page scripts can't read it, and other sites can't make the browser send it.
        httponly=True,
        samesite="strict",
        # This server sits behind two proxies and sees plain http, so it can't ask the request.
        secure=bool(state.proxy_secret),
    )


@routes.post("/logout", status_code=204)
def logout(request: Request, response: Response, state: State) -> None:
    """End this session."""
    with state.database.accounts.connection() as connection:
        accounts.log_out(connection, request.cookies.get(SESSION_COOKIE, ""))
    response.delete_cookie(SESSION_COOKIE)


@routes.get("/me")
def me(account: SignedIn) -> Account:
    """Who is signed in."""
    return account


@routes.post("/password", status_code=204)
def change_password(
    body: PasswordChange, request: Request, account: SignedIn, state: State
) -> None:
    """Change your own password. This browser stays signed in, and every other one is signed out."""
    if not state.email_limiter.allow(account.email):
        raise HTTPException(429, "Too many tries. Wait a minute, then try again.")
    token = request.cookies.get(SESSION_COOKIE, "")
    with state.database.accounts.connection() as connection:
        is_changed = accounts.change_password(
            connection, account.email, body.current, body.new, token
        )
    if not is_changed:
        raise HTTPException(400, "That is not your current password.")


@routes.get("/connect")
def connect(account: SignedIn, state: State) -> ConnectInfo:
    """Where to send calls, and what may be shown about the key."""
    with state.database.accounts.connection() as connection:
        key = accounts.key_info(connection, account.workspace_id)
    hosted = state.config.hosted
    return ConnectInfo(address=hosted.receive_url, key=key, keep_days=hosted.keep_days)


@routes.post("/key")
def replace_key(account: SignedIn, state: State) -> NewKey:
    """Make a new key and show it once. The old one stops working."""
    with state.database.accounts.connection() as connection:
        return accounts.make_key(connection, account.workspace_id)
