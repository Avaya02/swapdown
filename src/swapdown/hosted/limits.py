"""What keeps one sender from filling the server: the size of a request, and calls in a day."""

from psycopg import Connection
from psycopg.rows import DictRow
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send


class BodyLimit:
    """Reads a request before the app does, and stops once it is too large, whatever it claimed."""

    def __init__(self, app: ASGIApp, max_bytes: int) -> None:
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        body = b""
        is_more = True
        while is_more:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            body += message.get("body", b"")
            is_more = message.get("more_body", False)
            if len(body) > self.max_bytes:
                detail = f"Too large. One request may hold {self.max_bytes // 1000} KB."
                await JSONResponse({"detail": detail}, 413)(scope, receive, send)
                return
        unread = [{"type": "http.request", "body": body, "more_body": False}]

        async def read_again() -> Message:
            return unread.pop() if unread else await receive()

        await self.app(scope, read_again, send)


def is_day_full(connection: Connection[DictRow], max_calls: int, max_bytes: int) -> bool:
    """Whether the open workspace has sent all it may in the last 24 hours."""
    sent = connection.execute(
        """
        SELECT count(*) AS calls, coalesce(sum(size_bytes), 0) AS bytes FROM calls
        WHERE source = 'received' AND saved_at > now() - interval '1 day'
        """
    ).fetchone()
    return sent["calls"] >= max_calls or sent["bytes"] >= max_bytes
