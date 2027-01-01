"""The hosted app's server. It is separate from the public router and the only one with customers'
data."""

from fastapi import Depends, FastAPI

from swapdown.config import Config
from swapdown.hosted import compare_pages, google_sign_in, label_pages, pages, receive, sign_in
from swapdown.hosted.clean import FindNames
from swapdown.hosted.comparer import Comparer
from swapdown.hosted.database import Database
from swapdown.hosted.google import GoogleLogin
from swapdown.hosted.limits import BodyLimit
from swapdown.hosted.state import HostedState, State, from_our_pages
from swapdown.models.base import ModelClient
from swapdown.router.demo import RateLimiter

SECONDS_PER_DAY = 86_400


def create_app(
    config: Config,
    database: Database,
    find_names: FindNames,
    proxy_secret: str = "",
    google: GoogleLogin | None = None,
    job_reader: ModelClient | None = None,
    comparer: Comparer | None = None,
) -> FastAPI:
    """Build the server for one database. On the internet it needs a proxy_secret."""
    # No docs pages: this server has nothing to show a visitor.
    app = FastAPI(title="Swapdown app", version="0.1.0", openapi_url=None)
    limits = config.hosted
    app.state.hosted = HostedState(
        config=config,
        database=database,
        find_names=find_names,
        proxy_secret=proxy_secret,
        email_limiter=RateLimiter(limits.logins_per_minute),
        visitor_limiter=RateLimiter(limits.logins_per_visitor),
        call_limiter=RateLimiter(limits.calls_per_minute),
        label_limiter=RateLimiter(limits.labels_per_day, SECONDS_PER_DAY),
        google=google,
        job_reader=job_reader,
        comparer=comparer,
    )
    app.add_middleware(BodyLimit, max_bytes=limits.max_call_kb * 1000)
    app.add_api_route("/health", health)
    app.include_router(sign_in.routes, dependencies=[Depends(from_our_pages)])
    app.include_router(google_sign_in.routes, dependencies=[Depends(from_our_pages)])
    app.include_router(pages.routes, dependencies=[Depends(from_our_pages)])
    app.include_router(label_pages.routes, dependencies=[Depends(from_our_pages)])
    app.include_router(compare_pages.routes, dependencies=[Depends(from_our_pages)])
    app.include_router(receive.routes)
    return app


def health(state: State) -> dict[str, str]:
    """Says ok when the server and its database answer."""
    with state.database.accounts.connection(timeout=3) as connection:
        connection.execute("SELECT 1")
    return {"status": "ok"}
