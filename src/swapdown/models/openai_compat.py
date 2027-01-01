"""Client for servers that speak the OpenAI chat API: Ollama, vLLM, the student and the router."""

import time
from collections.abc import AsyncIterator
from dataclasses import replace
from typing import Any

import httpx

from swapdown.config import ModelSettings
from swapdown.messages import read_chunk
from swapdown.models.base import COST_HEADER, ModelError, ModelResponse, estimate_cost


class OpenAICompatClient:
    """Sends prompts to an OpenAI-compatible /chat/completions endpoint."""

    def __init__(
        self,
        name: str,
        settings: ModelSettings,
        http_client: httpx.Client | None = None,
        async_http_client: httpx.AsyncClient | None = None,
        api_key: str = "",
    ) -> None:
        if settings.base_url is None:
            raise ModelError(f"Model '{name}' needs a base_url in swapdown.toml.")
        self.name = name
        self.settings = settings
        self.url = f"{settings.base_url}/chat/completions"
        self.headers = {"authorization": f"Bearer {api_key}"} if api_key else {}
        # Tests pass in clients with a fake transport, so no real server is needed.
        self.http_client = http_client or httpx.Client(timeout=settings.timeout_seconds)
        self.async_http_client = async_http_client

    def build_payload(self, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        """The request body: the prompt, temperature 0, and Qwen3.5's thinking switched off."""
        messages = [{"role": "user", "content": user_prompt}]
        if system_prompt:
            # Some companies refuse an empty message.
            messages.insert(0, {"role": "system", "content": system_prompt})
        return {
            "model": self.settings.model_id,
            "messages": messages,
            "temperature": 0,
            # Ollama's Qwen3.5 default of 1.5 punishes the repeated keys and digits JSON needs.
            "presence_penalty": 0,
            # Qwen3.5 thinks by default: on Ollama it spent 75 s and 4,000 tokens to say "hi".
            "reasoning_effort": "none",
            **self.settings.extra_body,
        }

    def complete(self, system_prompt: str, user_prompt: str) -> ModelResponse:
        """Send one prompt and return the model's reply."""
        started = time.perf_counter()
        try:
            response = self.http_client.post(
                self.url,
                json=self.build_payload(system_prompt, user_prompt),
                headers=self.headers,
            )
            response.raise_for_status()
        except httpx.HTTPError as error:
            raise self.call_failed(error) from error
        return self.to_response(response, started)

    async def acomplete(self, system_prompt: str, user_prompt: str) -> ModelResponse:
        """The same call as complete(), without blocking other requests. Used by the router."""
        started = time.perf_counter()
        try:
            response = await self.get_async_client().post(
                self.url,
                json=self.build_payload(system_prompt, user_prompt),
                headers=self.headers,
            )
            response.raise_for_status()
        except httpx.HTTPError as error:
            raise self.call_failed(error) from error
        return self.to_response(response, started)

    async def astream(self, system_prompt: str, user_prompt: str) -> AsyncIterator[str]:
        """Yield the reply piece by piece. Leaving early closes the call, so the model stops."""
        payload = {**self.build_payload(system_prompt, user_prompt), "stream": True}
        try:
            async with self.get_async_client().stream(
                "POST", self.url, json=payload, headers=self.headers
            ) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    chunk = read_chunk(line) or {}
                    for choice in chunk.get("choices") or []:
                        piece = (choice.get("delta") or {}).get("content")
                        if piece:
                            yield piece
        except httpx.HTTPError as error:
            raise self.call_failed(error) from error

    def get_async_client(self) -> httpx.AsyncClient:
        """The async HTTP client, made on first use, inside the server's event loop."""
        if self.async_http_client is None:
            self.async_http_client = httpx.AsyncClient(timeout=self.settings.timeout_seconds)
        return self.async_http_client

    def call_failed(self, error: httpx.HTTPError) -> ModelError:
        """The error to raise when the server cannot be reached or says no."""
        return ModelError(
            f"Call to {self.name} at {self.url} failed: {error}. Is the server running?"
        )

    def to_response(self, response: httpx.Response, started: float) -> ModelResponse:
        """Read the JSON body and turn it into a ModelResponse."""
        latency_ms = round((time.perf_counter() - started) * 1000)
        try:
            body = response.json()
        except ValueError as error:
            raise ModelError(f"{self.name} returned a reply that is not JSON.") from error
        parsed = parse_chat_response(body, latency_ms, self.settings)
        if COST_HEADER in response.headers:
            return replace(parsed, cost_usd=float(response.headers[COST_HEADER]))
        return parsed


def parse_chat_response(
    body: dict[str, Any], latency_ms: int, settings: ModelSettings
) -> ModelResponse:
    """Turn a /chat/completions JSON body into a ModelResponse."""
    try:
        text = body["choices"][0]["message"]["content"]
        input_tokens = body["usage"]["prompt_tokens"]
        output_tokens = body["usage"]["completion_tokens"]
    except (KeyError, IndexError, TypeError) as error:
        raise ModelError(f"Unexpected response shape from the server: {body}") from error
    if not text:
        raise ModelError("The model returned no text. It may have run out of tokens.")
    cost_usd = estimate_cost(settings, input_tokens, output_tokens)
    # OpenRouter reports what the call really cost, whichever company served it.
    if isinstance(body["usage"].get("cost"), int | float):
        cost_usd = float(body["usage"]["cost"])
    # The Swapdown router adds a block saying what it did, including the call's real cost.
    routing = body.get("swapdown")
    if isinstance(routing, dict) and "cost_usd" in routing:
        cost_usd = float(routing["cost_usd"])
    return ModelResponse(
        text=text,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        latency_ms=latency_ms,
        cost_usd=cost_usd,
        answered_by=str(body.get("model", "")),
    )
