from limits import Limits


class Clock:
    now = 0.0

    def __call__(self) -> float:
        return self.now


def test_a_visitor_gets_the_hourly_number_then_waits() -> None:
    clock = Clock()
    limits = Limits(per_hour=2, per_day=100, clock=clock)
    ada, bob = limits.visitor("203.0.113.1"), limits.visitor("203.0.113.2")
    assert [limits.take(ada) for _ in range(3)] == [True, True, False]
    assert limits.take(bob)
    clock.now = 3599
    assert limits.left(ada) == 0
    clock.now = 3600
    assert limits.left(ada) == 2


def test_the_day_has_a_total_for_everyone() -> None:
    clock = Clock()
    limits = Limits(per_hour=12, per_day=3, clock=clock)
    assert [limits.take(limits.visitor(f"203.0.113.{n}")) for n in range(4)] == [True, True, True, False]
    clock.now = 86400
    assert limits.take(limits.visitor("203.0.113.9"))


def test_one_home_on_ipv6_is_one_visitor() -> None:
    limits = Limits()
    assert limits.visitor("2001:db8:1:2::a") == limits.visitor("2001:db8:1:2:ffff::b")
    assert limits.visitor("2001:db8:1:2::a") != limits.visitor("2001:db8:1:3::a")


def test_addresses_are_not_kept_in_clear() -> None:
    limits = Limits()
    limits.take(limits.visitor("203.0.113.1"))
    assert "203.0.113.1" not in repr(limits._visitors)
