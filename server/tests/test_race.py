import asyncio
import time
from contextlib import asynccontextmanager

import litellm
import pytest

from fake_hosts import FakeHosts
from race import _CALLBACK_LISTS, CHECK_AFTER, Race

pytestmark = pytest.mark.anyio


@asynccontextmanager
async def ready(questions: int = 8):
    hosts = FakeHosts()
    await hosts.start()
    try:
        yield Race(hosts, questions=questions, gap=0.02)
    finally:
        await hosts.stop()


async def last(run) -> dict:
    return [event async for event in run.follow()][-1][1]


async def test_a_403_is_called_every_time_now_and_never_again_after_the_check() -> None:
    async with ready(questions=CHECK_AFTER + 6) as race:
        events = [event async for event in race.join("403").follow()]
    totals = events[-1][1]
    assert totals["now"]["brokenCalls"] >= CHECK_AFTER + 5
    assert totals["fixed"]["brokenCalls"] <= CHECK_AFTER
    assert [data for name, data in events if name == "check"] == [{"lane": "fixed", "i": CHECK_AFTER}]
    after = [data["first"] for name, data in events if name == "dot" and data["lane"] == "fixed" and data["i"] > CHECK_AFTER]
    assert after == ["healthy"] * 6


async def test_a_provider_that_works_again_comes_back() -> None:
    hosts = FakeHosts()
    await hosts.start()
    try:
        race = Race(hosts)
        router = race._router("r", "403", "fixed")
        ids = {deployment["model_info"]["id"] for deployment in router.model_list}
        await race._check(router)
        assert router.health_state_cache.get_unhealthy_deployment_ids() == {"r-fixed-broken"}
        for deployment in router.model_list:
            deployment["litellm_params"]["api_base"] = deployment["litellm_params"]["api_base"].replace("/403/", "/ok/")
        await race._check(router)
        assert router.health_state_cache.get_unhealthy_deployment_ids() == set()
        assert ids == {"r-fixed-broken", "r-fixed-healthy"}
        router.discard()
    finally:
        await hosts.stop()


async def test_when_every_provider_fails_the_check_none_is_left_out() -> None:
    hosts = FakeHosts()
    await hosts.start()
    try:
        race = Race(hosts)
        router = race._router("r", "403", "fixed")
        states = {d["model_info"]["id"]: {"is_healthy": False, "timestamp": time.time(), "reason": ""} for d in router.model_list}
        router.health_state_cache.set_deployment_health_states(states)
        answer = await router.acompletion(model="demo", messages=[{"role": "user", "content": "question 1"}])
        assert answer.choices[0].message.content == "ok"
        router.discard()
    finally:
        await hosts.stop()


async def test_a_slow_provider_is_treated_alike_in_both_lanes() -> None:
    async with ready() as race:
        totals = await last(race.join("slow"))
    # The exact count depends on how busy the machine is; what matters is that neither lane keeps calling it.
    assert 1 <= totals["now"]["brokenCalls"] <= 3
    assert 1 <= totals["fixed"]["brokenCalls"] <= 3


async def test_a_late_visitor_sees_the_whole_test_and_other_tests_wait() -> None:
    async with ready() as race:
        run = race.join("401")
        await asyncio.sleep(0.4)
        assert race.join("401") is run
        assert race.join("500") is None
        names = [name async for name, _ in run.follow()]
        assert [name for name in names if name != "check"] == ["start", *["dot"] * 16, "end"]
        after = race.join("500")
        assert after is not None and after is not run
        await last(after)


async def test_nothing_piles_up_in_litellm_after_a_test() -> None:
    before = {name: len(getattr(litellm, name, [])) for name in _CALLBACK_LISTS}
    async with ready(questions=2) as race:
        await last(race.join("403"))
    assert {name: len(getattr(litellm, name, [])) for name in _CALLBACK_LISTS} == before


async def test_a_question_nobody_answers_does_not_stop_the_race(monkeypatch) -> None:
    async def no_answer(**_) -> None:
        raise litellm.InternalServerError("internal server error", "openai", "demo")

    async with ready(questions=2) as race:
        build = race._router

        def router(*args):
            built = build(*args)
            built.acompletion = no_answer
            return built

        monkeypatch.setattr(race, "_router", router)
        events = [event async for event in race.join("500").follow()]
    assert [data["answered"] for name, data in events if name == "dot"] == [False] * 4
    assert events[-1][0] == "end"
    assert events[-1][1]["now"]["noAnswer"] == 2
