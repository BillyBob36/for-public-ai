"""The router test: 40 questions, two real LiteLLM routers side by side, one simulated provider down.

`now` runs with the settings of Public AI's chart. `fixed` adds the ones of the patch listed on the page.
"""

import asyncio
import os
import statistics
import time
from collections.abc import AsyncIterator
from itertools import count

os.environ.setdefault("LITELLM_LOCAL_MODEL_COST_MAP", "True")

import litellm

# LiteLLM's provider test needs this module. Without it, it says nothing and calls every provider broken.
import litellm.proxy.litellm_pre_call_utils  # noqa: F401
from litellm import Router
from litellm.proxy.health_check import build_deployment_health_states, perform_health_check

from fake_hosts import FakeHosts

MODES = ("403", "401", "500", "slow")
LANES = ("now", "fixed")
QUESTIONS = 40
GAP = 0.08
COOLDOWN_SECONDS = 30
# The gateway tests its providers every 5 minutes. A race lasts a few seconds, so here the test comes after question 5.
CHECK_AFTER = 5

# The patch: charts/platform/charts/litellm/templates/configmap.yaml, branch fix/skip-failing-providers.
PATCH = {
    "cooldown_time": COOLDOWN_SECONDS,
    "enable_health_check_routing": True,
    "health_check_ignore_transient_errors": True,
    "background_health_check_model_groups": ["demo"],
}

# What the proxy does with `litellm_settings` in charts/platform/charts/litellm/values.yaml: plain module globals.
litellm.num_retries = 5
litellm.allowed_fails = 1
litellm.cooldown_time = COOLDOWN_SECONDS
litellm.suppress_debug_info = True
litellm.telemetry = False

_CALLBACK_LISTS = (
    "callbacks",
    "input_callback",
    "success_callback",
    "failure_callback",
    "service_callback",
    "_async_input_callback",
    "_async_success_callback",
    "_async_failure_callback",
)

Event = tuple[str, dict]


class Run:
    """One test in progress. Anyone who arrives late gets it from the start."""

    def __init__(self, mode: str) -> None:
        self.mode = mode
        self.events: list[Event] = []
        self.over = False
        self._news = asyncio.Condition()

    async def emit(self, name: str, data: dict) -> None:
        async with self._news:
            self.events.append((name, data))
            self._news.notify_all()

    async def close(self) -> None:
        async with self._news:
            self.over = True
            self._news.notify_all()

    async def follow(self) -> AsyncIterator[Event]:
        read = 0
        while True:
            async with self._news:
                await self._news.wait_for(lambda: self.over or len(self.events) > read)
                fresh = self.events[read:]
                over = self.over
            for event in fresh:
                yield event
            read += len(fresh)
            if over and read == len(self.events):
                return


class Race:
    def __init__(self, hosts: FakeHosts, questions: int = QUESTIONS, gap: float = GAP) -> None:
        self._hosts = hosts
        self._questions = questions
        self._gap = gap
        self._ids = count(1)
        self._current: Run | None = None
        self._task: asyncio.Task | None = None

    def join(self, mode: str) -> Run | None:
        """The run in progress for this mode, a new one, or None when another mode is running."""
        if self._current and not self._current.over:
            return self._current if self._current.mode == mode else None
        self._current = Run(mode)
        self._task = asyncio.create_task(self._go(self._current))
        return self._current

    async def _go(self, run: Run) -> None:
        run_id = f"r{next(self._ids)}"
        saved = {name: list(getattr(litellm, name, [])) for name in _CALLBACK_LISTS}
        try:
            await run.emit("start", {"n": self._questions})
            totals = await asyncio.gather(*(self._lane(run, run_id, lane) for lane in LANES))
            await run.emit("end", dict(zip(LANES, totals, strict=True)))
        finally:
            for name, value in saved.items():
                if hasattr(litellm, name):
                    getattr(litellm, name)[:] = value
            await run.close()

    async def _lane(self, run: Run, run_id: str, lane: str) -> dict:
        router = self._router(run_id, run.mode, lane)
        times: list[float] = []
        broken_calls = no_answer = 0
        for question in range(1, self._questions + 1):
            started = time.perf_counter()
            answered = await self._ask(router, question)
            times.append((time.perf_counter() - started) * 1000)
            no_answer += not answered
            called = self._hosts.seen(run_id, lane, question)
            broken_calls += called.count("broken")
            await run.emit(
                "dot",
                {
                    "lane": lane,
                    "i": question,
                    "first": called[0] if called else "healthy",
                    "ms": round(times[-1]),
                    "brokenCalls": broken_calls,
                    "answered": answered,
                },
            )
            if lane == "fixed" and question == CHECK_AFTER:
                await self._check(router)
                await run.emit("check", {"lane": lane, "i": question})
            await asyncio.sleep(self._gap)
        router.discard()
        return {
            "brokenCalls": broken_calls,
            "noAnswer": no_answer,
            "medianMs": round(statistics.median(times)),
            "totalS": round(sum(times) / 1000, 1),
        }

    @staticmethod
    async def _ask(router: Router, question: int) -> bool:
        """False when every retry landed on the broken provider: rare, but it happens with a 500."""
        try:
            await router.acompletion(model="demo", messages=[{"role": "user", "content": f"question {question}"}])
        except Exception:  # LiteLLM's errors have no common base class
            return False
        return True

    @staticmethod
    async def _check(router: Router) -> None:
        """One round of LiteLLM's background health check, with LiteLLM's own functions."""
        healthy, unhealthy, _ = await perform_health_check(router.model_list, details=False)
        router.health_state_cache.set_deployment_health_states(build_deployment_health_states(healthy, unhealthy))

    def _router(self, run_id: str, mode: str, lane: str) -> Router:
        router = Router(
            model_list=[
                {
                    "model_name": "demo",
                    "litellm_params": {
                        "model": "openai/demo",
                        "api_base": f"{self._hosts.base}/{run_id}/{mode}/{lane}/{host}/v1",
                        "api_key": "none",
                    },
                    "model_info": {"id": f"{run_id}-{lane}-{host}"},
                }
                for host in ("broken", "healthy")
            ],
            routing_strategy="latency-based-routing",
            **(PATCH if lane == "fixed" else {}),
        )
        # LiteLLM drops a second latency logger as a duplicate unless one of its plain attributes differs.
        router.lowestlatency_logger.lane = f"{run_id}-{lane}"
        if not any(callback is router.lowestlatency_logger for callback in litellm.callbacks):
            litellm.callbacks.append(router.lowestlatency_logger)
        return router
