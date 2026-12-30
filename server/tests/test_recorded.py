import json

import httpx
import pytest

import app as server
import recorded
from catalog import PROVIDERS
from limits import Limits

pytestmark = pytest.mark.anyio

ANSWER = recorded.ANSWERS[0]
SEA_LION = next(item for item in recorded.ANSWERS if item["label"]["provider"] == "AI Singapore")


@pytest.fixture
def pauses(monkeypatch) -> list[float]:
    seen: list[float] = []

    async def no_wait(seconds: float) -> None:
        seen.append(seconds)

    monkeypatch.setattr(recorded.asyncio, "sleep", no_wait)
    return seen


@pytest.fixture
async def browser():
    def nothing_may_leave(request: httpx.Request) -> httpx.Response:
        raise AssertionError(f"The recorded page called {request.url}")

    server.app.state.limits = Limits()
    server.app.state.client = httpx.AsyncClient(transport=httpx.MockTransport(nothing_may_leave))
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=server.app), base_url="http://demo.test"
    ) as client:
        yield client


async def ask(browser: httpx.AsyncClient, model: str, question: str, swiss_only: bool = False) -> list:
    body = {"model": model, "messages": [{"role": "user", "content": question}], "swissOnly": swiss_only}
    text = (await browser.post("/api/chat", json=body)).text
    blocks = [block.split("\n", 1) for block in text.strip().split("\n\n")]
    return [(name.removeprefix("event: "), json.loads(data.removeprefix("data: "))) for name, data in blocks]


async def test_the_page_is_told_the_answers_are_recorded(browser) -> None:
    config = (await browser.get("/api/config")).json()
    assert config["live"] is False
    assert config["recorded"] == recorded.ANSWERS
    assert {item["model"] for item in config["recorded"]} == {model["id"] for model in config["models"]}


async def test_a_recorded_answer_is_played_word_for_word_at_its_own_speed(browser, pauses) -> None:
    events = await ask(browser, ANSWER["model"], ANSWER["question"])
    assert events[0] == ("label", ANSWER["label"])
    assert "".join(data["t"] for name, data in events if name == "token") == ANSWER["answer"]
    assert events[-1] == ("done", {"seconds": ANSWER["seconds"], "firstToken": ANSWER["firstToken"]})
    assert sum(pauses) == pytest.approx(ANSWER["seconds"])


async def test_any_other_question_is_turned_away(browser) -> None:
    events = await ask(browser, ANSWER["model"], "Hello?")
    assert [(name, data["code"]) for name, data in events] == [("error", "limit")]


async def test_swiss_only_still_refuses(browser) -> None:
    events = await ask(browser, SEA_LION["model"], SEA_LION["question"], swiss_only=True)
    assert [name for name, _ in events] == ["refused"]


async def test_the_server_starts_without_a_key(monkeypatch) -> None:
    monkeypatch.delenv("PUBLICAI_API_KEY", raising=False)
    async with server.lifespan(server.app):
        assert server.app.state.client is None


def test_recorded_labels_follow_the_provider_table():
    known = {provider.name: (provider.country, provider.country_name) for provider in PROVIDERS.values()}
    for item in recorded.ANSWERS:
        label = item["label"]
        assert (label["country"], label["countryName"]) == known[label["provider"]]
