"""Counts answers per visitor and per day. Addresses are hashed with a salt that dies with the process."""

import hashlib
import hmac
import ipaddress
import secrets
import time
from collections import deque

HOUR = 3600
DAY = 86400


class Limits:
    def __init__(self, per_hour: int = 12, per_day: int = 400, clock=time.monotonic) -> None:
        self.per_hour = per_hour
        self.per_day = per_day
        self._clock = clock
        self._salt = secrets.token_bytes(32)
        self._visitors: dict[str, deque[float]] = {}
        self._all: deque[float] = deque()

    def visitor(self, address: str) -> str:
        try:
            ip = ipaddress.ip_address(address)
            if ip.version == 6:
                # One home usually holds a whole /64.
                address = str(ipaddress.ip_network((ip, 64), strict=False))
        except ValueError:
            pass
        return hmac.new(self._salt, address.encode(), hashlib.sha256).hexdigest()

    def left(self, visitor: str) -> int:
        self._forget_old()
        mine = self.per_hour - len(self._visitors.get(visitor, ()))
        return max(0, min(mine, self.per_day - len(self._all)))

    def take(self, visitor: str) -> bool:
        if self.left(visitor) <= 0:
            return False
        now = self._clock()
        self._visitors.setdefault(visitor, deque()).append(now)
        self._all.append(now)
        return True

    def _forget_old(self) -> None:
        now = self._clock()
        while self._all and now - self._all[0] >= DAY:
            self._all.popleft()
        for key in list(self._visitors):
            times = self._visitors[key]
            while times and now - times[0] >= HOUR:
                times.popleft()
            if not times:
                del self._visitors[key]
