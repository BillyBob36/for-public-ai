"""Server for the demo page: model list, chat relay, router test and static files.

It keeps no question and no answer: nothing is written to disk or to the logs.
"""

import contextlib
import json
import mimetypes
import os
from collections.abc import AsyncIterator
from pathlib import Path

import httpx
from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.middleware.gzip import GZipMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, PlainTextResponse, Response, StreamingResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

import recorded
import upstream
from catalog import MODELS, model_by_id
from fake_hosts import FakeHosts
from limits import Limits
from race import MODES, Race

API = os.environ.get("PUBLICAI_API_BASE", "https://api.publicai.co/v1")
# Off by default: the page then plays recorded answers and sends nothing to Public AI.
LIVE = os.environ.get("DEMO_LIVE") == "1"
ROOT = Path(os.environ.get("DEMO_ROOT", Path(__file__).resolve().parent.parent))
LITELLM_VERSION = "1.108.35"
MAX_BODY = 64_000
MAX_MESSAGES = 12
MAX_CHARS = 2000

mimetypes.add_type("text/plain", ".patch")  # shown in the browser instead of downloaded

HEADERS = {
    "content-security-policy": (
        "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
        "font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    ),
    "referrer-policy": "no-referrer",
    "x-content-type-options": "nosniff",
    "x-robots-tag": "noindex, nofollow",
}


class BadRequest(Exception):
    pass


def visitor(request: Request) -> str:
    # The reverse proxy appends the address it saw itself, so only the last one can be trusted.
    forwarded = request.headers.get("x-forwarded-for", "").rsplit(",", 1)[-1].strip()
    return request.app.state.limits.visitor(forwarded or (request.client.host if request.client else "local"))


async def read_question(request: Request) -> tuple[object, list[dict], bool]:
    raw = b""
    async for chunk in request.stream():
        raw += chunk
        if len(raw) > MAX_BODY:
            raise BadRequest("That is too long for this demo.")
    try:
        payload = json.loads(raw)
        model = model_by_id(payload["model"])
        messages = [{"role": item["role"], "content": item["content"].strip()} for item in payload["messages"]]
    except (ValueError, KeyError, TypeError, AttributeError) as problem:
        raise BadRequest("I could not read that question.") from problem
    if model is None:
        raise BadRequest("This page only offers the four models in the list.")
    messages = messages[-MAX_MESSAGES:]
    if not messages or messages[-1]["role"] != "user" or not messages[-1]["content"]:
        raise BadRequest("Write a question first.")
    if any(item["role"] not in ("user", "assistant") for item in messages):
        raise BadRequest("I could not read that question.")
    if any(item["role"] == "user" and len(item["content"]) > MAX_CHARS for item in messages):
        raise BadRequest(f"Questions stop at {MAX_CHARS} characters here.")
    messages = [{**item, "content": item["content"][: 2 * MAX_CHARS]} for item in messages if item["content"]]
    return model, messages, payload.get("swissOnly") is True


async def config(request: Request) -> JSONResponse:
    limits: Limits = request.app.state.limits
    return JSONResponse(
        {
            "models": [model.public() for model in MODELS],
            "limits": {"left": limits.left(visitor(request)), "perHour": limits.per_hour},
            "race": {"litellm": LITELLM_VERSION},
            "live": LIVE,
            "recorded": [] if LIVE else recorded.ANSWERS,
        },
        headers={"cache-control": "no-store"},
    )


async def chat(request: Request) -> StreamingResponse:
    limits: Limits = request.app.state.limits
    try:
        model, messages, swiss_only = await read_question(request)
    except BadRequest as problem:
        return stream(once(upstream.error("limit", str(problem))))
    if not LIVE:
        return stream(recorded.replay(model, messages[-1]["content"], swiss_only))
    nothing_to_send = swiss_only and not model.swiss
    if not nothing_to_send and not limits.take(visitor(request)):
        text = f"You have used the {limits.per_hour} answers per hour this page allows. It runs on a small personal key."
        return stream(once(upstream.error("limit", text)))
    return stream(upstream.ask(request.app.state.client, model, messages, swiss_only))


async def race(request: Request) -> StreamingResponse:
    mode = request.query_params.get("mode")
    if mode not in MODES:
        return stream(once(("busy", {"text": "Unknown test."})))
    run = request.app.state.race.join(mode)
    if run is None:
        return stream(once(("busy", {"text": "Another visitor is running a test. Try again in ten seconds."})))
    return stream(run.follow())


async def once(event: upstream.Event) -> AsyncIterator[upstream.Event]:
    yield event


def stream(events: AsyncIterator[upstream.Event]) -> StreamingResponse:
    async def lines() -> AsyncIterator[str]:
        async with contextlib.aclosing(events):
            async for name, data in events:
                yield f"event: {name}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"

    return StreamingResponse(
        lines(), media_type="text/event-stream", headers={"cache-control": "no-store", "x-accel-buffering": "no"}
    )


async def healthz(_: Request) -> PlainTextResponse:
    return PlainTextResponse("ok")


async def no_face(_: Request) -> Response:
    # The kiosk asks here for a face to go with the voice. This page has none, so it only speaks.
    return Response(status_code=204)


async def robots(_: Request) -> PlainTextResponse:
    return PlainTextResponse("User-agent: *\nDisallow: /\n")


class SiteFiles(StaticFiles):
    async def get_response(self, path: str, scope):
        response = await super().get_response(path, scope)
        fixed_name = path.replace("\\", "/").startswith("assets/")
        response.headers["cache-control"] = "public, max-age=31536000, immutable" if fixed_name else "no-cache"
        return response


class VoiceFiles(StaticFiles):
    """The voice that reads answers aloud. Its big files are gzip already, so they are announced as such."""

    async def get_response(self, path: str, scope):
        response = await super().get_response(path, scope)
        fixed_name = path.replace("\\", "/").startswith("data/")
        response.headers["cache-control"] = "public, max-age=31536000, immutable" if fixed_name else "no-cache"
        if fixed_name and response.status_code == 200:
            response.headers["content-type"] = "application/octet-stream"
            response.headers["content-encoding"] = "gzip"
        return response


class SecurityHeaders:
    def __init__(self, app) -> None:
        self.app = app
        self.extra = [(name.encode(), value.encode()) for name, value in HEADERS.items()]

    async def __call__(self, scope, receive, send) -> None:
        async def send_with_headers(message) -> None:
            if message["type"] == "http.response.start":
                message["headers"] = [*message.get("headers", []), *self.extra]
            await send(message)

        await self.app(scope, receive, send_with_headers if scope["type"] == "http" else send)


@contextlib.asynccontextmanager
async def lifespan(app: Starlette):
    hosts = FakeHosts()
    await hosts.start()
    app.state.limits = Limits()
    app.state.race = Race(hosts)
    app.state.client = None
    if LIVE:
        app.state.client = httpx.AsyncClient(
            base_url=API,
            headers={
                "authorization": f"Bearer {os.environ['PUBLICAI_API_KEY']}",
                "user-agent": "for-public-ai-demo/1.0",
            },
            timeout=httpx.Timeout(25, connect=10),
        )
    try:
        yield
    finally:
        if app.state.client:
            await app.state.client.aclose()
        await hosts.stop()


app = Starlette(
    routes=[
        Route("/api/config", config),
        Route("/api/chat", chat, methods=["POST"]),
        Route("/api/race", race),
        Route("/api/kiosk/session", no_face, methods=["POST"]),
        Route("/healthz", healthz),
        Route("/robots.txt", robots),
        Mount("/rules", SiteFiles(directory=ROOT / "patches" / "rules", html=True, check_dir=False)),
        Mount("/patches", SiteFiles(directory=ROOT / "patches", html=True, check_dir=False)),
        Mount("/kiosk", VoiceFiles(directory=ROOT / "kiosk" / "dist", check_dir=False)),
        Mount("/", SiteFiles(directory=ROOT / "web" / "dist", html=True, check_dir=False)),
    ],
    middleware=[Middleware(SecurityHeaders), Middleware(GZipMiddleware, minimum_size=1024)],
    lifespan=lifespan,
)
