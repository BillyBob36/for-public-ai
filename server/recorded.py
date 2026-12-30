"""Real answers from Public AI's API, kept with their timings and played back while the live chat is off."""

import asyncio
import json
import re
from collections.abc import AsyncIterator
from pathlib import Path

from catalog import Model
from upstream import Event, error

ANSWERS: list[dict] = json.loads(Path(__file__).with_name("recorded.json").read_text(encoding="utf-8"))


async def replay(model: Model, question: str, swiss_only: bool) -> AsyncIterator[Event]:
    if swiss_only and not model.swiss:
        yield "refused", {"text": model.refusal}
        return
    answer = next((item for item in ANSWERS if item["model"] == model.id and item["question"] == question), None)
    if answer is None:
        yield error("limit", "The live chat is off for now. Pick one of the recorded questions.")
        return
    yield "label", answer["label"]
    await asyncio.sleep(answer["firstToken"])
    words = re.findall(r"\s*\S+", answer["answer"])
    pause = (answer["seconds"] - answer["firstToken"]) / len(words)
    for word in words:
        yield "token", {"t": word}
        await asyncio.sleep(pause)
    yield "done", {"seconds": answer["seconds"], "firstToken": answer["firstToken"]}
