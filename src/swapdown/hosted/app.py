"""The hosted app's server. It is separate from the public router and the only one with customers'
data."""

from fastapi import FastAPI

from swapdown.config import Config
from swapdown.hosted import pages, receive, sign_in
from swapdown.hosted.database import Database
from swapdown.hosted.state import HostedState
from swapdown.router.demo import RateLimiter


def create_app(config: Config, database: Database) -> FastAPI:
    """Build the server for one database."""
    app = FastAPI(title="Swapdown app", version="0.1.0")
    app.state.hosted = HostedState(
        config=config,
        database=database,
        login_limiter=RateLimiter(config.hosted.logins_per_minute),
    )
    app.include_router(sign_in.routes)
    app.include_router(pages.routes)
    app.include_router(receive.routes)
    return app
