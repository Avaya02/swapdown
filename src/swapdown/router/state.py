"""What every request handler needs, made once when the server starts."""

from dataclasses import dataclass, field

from fastapi import Request

from swapdown.config import Config
from swapdown.jobs.base import Job
from swapdown.models.base import StreamingModelClient
from swapdown.router.demo import RateLimiter
from swapdown.router.modes import Router
from swapdown.router.passthrough import Passthrough
from swapdown.router.schemas import ModelAnswer, Sample


@dataclass
class AppState:
    """The settings, the models and the demo's saved answers."""

    config: Config
    job: Job
    student: StreamingModelClient
    # Both are None on the public demo, so it can never spend big-model credits.
    router: Router | None
    passthrough: Passthrough | None
    limiter: RateLimiter
    samples: dict[str, Sample] = field(default_factory=dict)
    # The student's answers to samples: saved ones first, then any newer live ones.
    sample_answers: dict[str, ModelAnswer] = field(default_factory=dict)


def get_state(request: Request) -> AppState:
    """The one AppState, kept on the running app."""
    return request.app.state.swapdown
