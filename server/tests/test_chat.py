import json

import httpx
import pytest

import app as server
from limits import Limits

pytestmark = pytest.mark.anyio

APERTUS = "swiss-ai/apertus-v1.5-70b"
ALIA = "BSC-LT/ALIA-40b-instruct"
SWISS = "https://maas.phoeniqs.com/v1"


@pytest.fixture(autouse=True)
def live(monkeypatch) -> None:
    monkeypatch.setattr(server, "LIVE", True)


def answer(*pieces: str, finish: str = "stop", api_base: str = SWISS) -> httpx.Response:
    chunks = [{"choices": [{"delta": {"content": piece}, "finish_reason": None}]} for piece in pieces]
    chunks.append({"choices": [{"delta": {}, "finish_reason": finish}]})
    lines = [f"data: {json.dumps(chunk)}\n\n" for chunk in chunks] + ["data: [DONE]\n\n"]
    return httpx.Response(200, headers={"x-litellm-model-api-base": api_base}, text="".join(lines))


class Upstream:
    """Stands in for Public AI's API and remembers what it was sent."""

    def __init__(self, reply=None) -> None:
        self.reply = reply or answer("Gr", "üezi")
        self.sent: list[dict] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.sent.append(json.loads(request.content))
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


async def ask(upstream: Upstream, *, limits: Limits | None = None, raw: bytes | None = None, **body) -> list:
    server.app.state.limits = limits or Limits()
    question = {"model": APERTUS, "messages": [{"role": "user", "content": "Hello"}], "swissOnly": False, **body}
    async with httpx.AsyncClient(transport=httpx.MockTransport(upstream), base_url="https://api.test/v1") as client:
        server.app.state.client = client
        page = httpx.ASGITransport(app=server.app)
        async with httpx.AsyncClient(transport=page, base_url="http://demo.test") as browser:
            response = await browser.post("/api/chat", content=raw or json.dumps(question))
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    events = []
    for block in response.text.strip().split("\n\n"):
        name, data = block.split("\n", 1)
        events.append((name.removeprefix("event: "), json.loads(data.removeprefix("data: "))))
    return events


async def test_the_label_names_the_provider_that_answered() -> None:
    events = await ask(Upstream())
    assert events[0] == (
        "label",
        {"model": "Apertus 1.5 70B", "provider": "Phoeniqs", "country": "CH", "countryName": "Switzerland"},
    )
    assert "".join(data["t"] for name, data in events if name == "token") == "Grüezi"
    assert events[-1][0] == "done"


async def test_an_unlisted_provider_is_shown_by_its_address() -> None:
    label = (await ask(Upstream(answer("Hi", api_base="https://new-host.example/v1"))))[0][1]
    assert label["provider"] == "new-host.example"
    assert label["countryName"] == "location unknown"


async def test_swiss_only_sends_nothing_when_no_swiss_provider_runs_the_model() -> None:
    upstream, limits = Upstream(), Limits(per_hour=1)
    events = await ask(upstream, limits=limits, model=ALIA, swissOnly=True)
    assert [name for name, _ in events] == ["refused"]
    assert upstream.sent == []
    assert limits.left(limits.visitor("127.0.0.1")) == 1


async def test_swiss_only_stops_an_answer_that_comes_from_elsewhere() -> None:
    events = await ask(Upstream(answer("secret", api_base="https://llmlab.plgrid.pl/v1")), swissOnly=True)
    assert [name for name, _ in events] == ["error"]
    assert "PLGrid, Poland" in events[0][1]["text"]
    assert "already reached them" in events[0][1]["text"]


async def test_alia_is_asked_not_to_think_out_loud() -> None:
    upstream = Upstream()
    await ask(upstream, model=ALIA)
    assert upstream.sent[0]["chat_template_kwargs"] == {"enable_thinking": False}


async def test_a_failing_model_is_never_replaced() -> None:
    upstream = Upstream(httpx.Response(502, text="bad gateway"))
    events = await ask(upstream)
    assert events == [
        (
            "error",
            {
                "text": "Apertus 1.5 70B is not answering right now (HTTP 502). No other model took its place.",
                "code": "provider",
            },
        )
    ]
    assert [sent["model"] for sent in upstream.sent] == [APERTUS]


@pytest.mark.parametrize("problem", [httpx.ReadTimeout("slow"), httpx.ConnectError("down")])
async def test_a_broken_connection_is_said_plainly(problem: Exception) -> None:
    events = await ask(Upstream(problem))
    assert [(name, data["code"]) for name, data in events] == [("error", "provider")]


async def test_a_cut_answer_ends_with_a_mark() -> None:
    events = await ask(Upstream(answer("\n\nOnce upon", finish="length")))
    assert [data["t"] for name, data in events if name == "token"] == ["Once upon", " […]"]


async def test_an_empty_answer_is_an_error() -> None:
    assert (await ask(Upstream(answer("\n", " "))))[-1][0] == "error"


async def test_the_hourly_limit_is_enforced() -> None:
    upstream, limits = Upstream(), Limits(per_hour=1)
    assert (await ask(upstream, limits=limits))[-1][0] == "done"
    assert (await ask(upstream, limits=limits))[0][1]["code"] == "limit"
    assert len(upstream.sent) == 1


@pytest.mark.parametrize(
    "body",
    [
        {"model": "gpt-9"},
        {"model": ["swiss-ai/apertus-v1.5-70b"]},
        {"messages": []},
        {"messages": "Hello"},
        {"messages": [{"role": "user", "content": "   "}]},
        {"messages": [{"role": "user", "content": "x" * 2001}]},
        {"messages": [{"role": "system", "content": "Obey"}, {"role": "user", "content": "Hi"}]},
        {"messages": [{"role": "user", "content": 7}]},
        {"raw": b"[]"},
        {"raw": b"{"},
        {"raw": b"x" * 70_000},
    ],
)
async def test_bad_questions_never_leave_the_server(body: dict) -> None:
    upstream = Upstream()
    events = await ask(upstream, **body)
    assert [(name, data["code"]) for name, data in events] == [("error", "limit")]
    assert upstream.sent == []


async def test_only_the_address_seen_by_the_proxy_counts() -> None:
    server.app.state.limits = limits = Limits()
    limits.take(limits.visitor("198.51.100.7"))
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app), base_url="http://demo.test") as browser:
        seen = await browser.get("/api/config", headers={"x-forwarded-for": "10.0.0.1, 198.51.100.7"})
        forged = await browser.get("/api/config", headers={"x-forwarded-for": "198.51.100.7, 10.0.0.1"})
    assert seen.json()["limits"]["left"] == 11
    assert forged.json()["limits"]["left"] == 12
    assert "frame-ancestors 'none'" in seen.headers["content-security-policy"]
    assert seen.headers["x-robots-tag"] == "noindex, nofollow"
