"""Two simulated providers on a loopback port. They count every call they receive."""

import asyncio
import socket
from collections import defaultdict

import uvicorn
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route

# Seconds. A refusal comes back faster than an answer, as with a real provider.
REFUSAL_DELAY = 0.045
ANSWER_DELAY = 0.06
SLOW_DELAY = 1.2

REFUSALS = {
    "401": (401, "Your API key was rotated."),
    "403": (403, "insufficient permissions to access the resource"),
    "500": (500, "internal server error"),
}


class FakeHosts:
    def __init__(self) -> None:
        self.base = ""
        self.calls: dict[tuple[str, str, str], list[str]] = defaultdict(list)
        self._server: uvicorn.Server | None = None
        self._task: asyncio.Task | None = None

    async def start(self) -> None:
        listener = socket.socket()
        listener.bind(("127.0.0.1", 0))
        self.base = f"http://127.0.0.1:{listener.getsockname()[1]}"
        app = Starlette(routes=[Route("/{run}/{mode}/{lane}/{host}/v1/chat/completions", self._chat, methods=["POST"])])
        self._server = uvicorn.Server(uvicorn.Config(app, log_level="warning", access_log=False, lifespan="off"))
        self._server.install_signal_handlers = lambda: None
        self._task = asyncio.create_task(self._server.serve(sockets=[listener]))
        while not self._server.started:
            await asyncio.sleep(0.01)

    async def stop(self) -> None:
        if self._server and self._task:
            self._server.should_exit = True
            await self._task

    def seen(self, run: str, lane: str, question: int) -> list[str]:
        """Providers called for one question, in order."""
        return self.calls.pop((run, lane, str(question)), [])

    async def _chat(self, request: Request) -> JSONResponse:
        run, mode, lane, host = (request.path_params[key] for key in ("run", "mode", "lane", "host"))
        body = await request.json()
        kind, _, question = body["messages"][-1]["content"].partition(" ")
        if kind == "question":  # and not LiteLLM's own test of each provider
            self.calls[(run, lane, question)].append(host)
        if host == "broken" and mode in REFUSALS:
            await asyncio.sleep(REFUSAL_DELAY)
            status, message = REFUSALS[mode]
            return JSONResponse({"error": {"message": message, "type": "error", "code": status}}, status_code=status)
        await asyncio.sleep(SLOW_DELAY if host == "broken" else ANSWER_DELAY)
        return JSONResponse(
            {
                "id": f"answer-{question}",
                "object": "chat.completion",
                "created": 0,
                "model": "demo",
                "choices": [{"index": 0, "message": {"role": "assistant", "content": "ok"}, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 8, "completion_tokens": 1, "total_tokens": 9},
            }
        )
