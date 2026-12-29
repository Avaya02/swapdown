"""The HTTP server: the router's endpoint, the demo's try-it, and what the pages read."""

from fastapi import APIRouter, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from swapdown.config import Config
from swapdown.console.build import load_console
from swapdown.console.schemas import ConsoleData
from swapdown.jobs.base import load_job
from swapdown.models.base import StreamingModelClient
from swapdown.report import load_latest_report
from swapdown.router import chat, try_it
from swapdown.router.demo import RateLimiter, load_samples
from swapdown.router.modes import Router
from swapdown.router.passthrough import Passthrough
from swapdown.router.replay import load_latest_stats
from swapdown.router.schemas import (
    DemoReport,
    ModelAnswer,
    RouterStats,
    Sample,
)
from swapdown.router.state import AppState, get_state
from swapdown.scan import ScanReport, load_scan

routes = APIRouter()


@routes.get("/health")
async def health(request: Request) -> dict[str, str]:
    """Liveness check for Docker and the deploy platform."""
    router = get_state(request).router
    if router is None:
        return {"status": "ok", "mode": "demo-only"}
    student = "paused by the safety switch" if router.student_paused else "ok"
    return {"status": "ok", "mode": router.mode.value, "student": student}


@routes.get("/api/report/latest")
async def latest_report(request: Request) -> DemoReport:
    """The newest report card, with each model's display name."""
    config = get_state(request).config
    report = load_latest_report(config.pipeline.runs_dir)
    if report is None:
        raise HTTPException(404, "No report card yet. Run: swapdown report")
    labels = {name: settings.label for name, settings in config.models.items()}
    return DemoReport(report=report, labels=labels)


@routes.get("/api/router/stats")
async def router_stats(request: Request) -> RouterStats:
    """What the router did in the last replay."""
    stats = load_latest_stats(get_state(request).config.pipeline.runs_dir / "router" / "replays")
    if stats is None:
        raise HTTPException(404, "No replay yet. Run: swapdown replay")
    return stats


@routes.get("/api/scan")
async def latest_scan(request: Request) -> ScanReport:
    """Which steps of the example agent a small model could take over."""
    report = load_scan(get_state(request).config.pipeline.runs_dir)
    if report is None:
        raise HTTPException(404, "No scan yet. Run: swapdown scan")
    return report


@routes.get("/api/console")
async def console(request: Request) -> ConsoleData:
    """What the loop has done so far: models, agent runs, failures, gates and alerts."""
    data = load_console(get_state(request).config.pipeline.runs_dir / "demo")
    if data is None:
        raise HTTPException(404, "No console snapshot yet. Run: swapdown demo-export")
    return data


def saved_student_answers(samples: dict[str, Sample], student: str) -> dict[str, ModelAnswer]:
    """The student's saved answer to each sample that has one."""
    answers = {}
    for sample in samples.values():
        for answer in sample.saved_answers:
            if answer.model == student:
                answers[sample.id] = answer
    return answers


def create_app(
    config: Config,
    student: StreamingModelClient,
    router: Router | None,
    passthrough: Passthrough | None = None,
) -> FastAPI:
    """Build the server. Without a router and passthrough, only the demo's student runs."""
    app = FastAPI(title="Swapdown router", version="0.1.0")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.demo.allowed_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["content-type"],
    )
    samples = load_samples(config.pipeline.runs_dir / "demo")
    app.state.swapdown = AppState(
        config=config,
        job=load_job(config.job),
        student=student,
        router=router,
        passthrough=passthrough,
        limiter=RateLimiter(config.demo.tries_per_minute),
        samples=samples,
        sample_answers=saved_student_answers(samples, student.name),
    )
    app.include_router(routes)
    app.include_router(chat.routes)
    app.include_router(try_it.routes)
    return app
