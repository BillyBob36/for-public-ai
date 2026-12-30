"""Relays one question to Public AI's API and reads the real provider from the response headers."""

import json
import time
from collections.abc import AsyncIterator

import httpx

from catalog import Model, provider_for

MAX_TOKENS = 450
SYSTEM = (
    "Answer in the language of the question. Use 120 words or fewer, in plain text, without Markdown. "
    "If you are not sure of a fact, say so."
)

Event = tuple[str, dict]


def error(code: str, text: str) -> Event:
    return "error", {"text": text, "code": code}


async def ask(
    client: httpx.AsyncClient, model: Model, messages: list[dict], swiss_only: bool
) -> AsyncIterator[Event]:
    if swiss_only and not model.swiss:
        yield "refused", {"text": model.refusal}
        return

    body = {
        "model": model.id,
        "messages": [{"role": "system", "content": SYSTEM}, *messages],
        "max_tokens": MAX_TOKENS,
        "stream": True,
        **model.extra,
    }
    started = time.perf_counter()
    first_token = None
    cut = False
    try:
        async with client.stream("POST", "/chat/completions", json=body) as response:
            if response.status_code != 200:
                yield error("provider", _reason(model, response.status_code))
                return
            provider = provider_for(response.headers.get("x-litellm-model-api-base"))
            if swiss_only and provider.country != "CH":
                yield error(
                    "provider",
                    f"This answer was coming from {provider.name}, {provider.country_name}, so I stopped it. "
                    "Your question had already reached them.",
                )
                return
            yield (
                "label",
                {
                    "model": model.name,
                    "provider": provider.name,
                    "country": provider.country,
                    "countryName": provider.country_name,
                },
            )
            async for text, finish in _deltas(response):
                cut = cut or finish == "length"
                if first_token is None:
                    text = text.lstrip()
                    if text:
                        first_token = time.perf_counter() - started
                if text:
                    yield "token", {"t": text}
    except httpx.TimeoutException:
        yield error("provider", f"{model.name} took too long to answer. Nothing was switched behind your back.")
        return
    except httpx.HTTPError:
        yield error("provider", f"The connection to {model.name} broke. Nothing was switched behind your back.")
        return

    if first_token is None:
        yield error("provider", f"{model.name} sent an empty answer.")
        return
    if cut:
        yield "token", {"t": " […]"}
    yield "done", {"seconds": round(time.perf_counter() - started, 2), "firstToken": round(first_token, 2)}


def _reason(model: Model, status: int) -> str:
    if status == 429:
        return f"Public AI's API is busy for {model.name}. Try again in a minute."
    return f"{model.name} is not answering right now (HTTP {status}). No other model took its place."


async def _deltas(response: httpx.Response) -> AsyncIterator[tuple[str, str | None]]:
    async for line in response.aiter_lines():
        if not line.startswith("data:"):
            continue
        data = line[5:].strip()
        if data == "[DONE]":
            return
        try:
            choice = json.loads(data)["choices"][0]
        except (ValueError, KeyError, IndexError, TypeError):
            continue
        delta = choice.get("delta") or {}
        yield delta.get("content") or "", choice.get("finish_reason")
