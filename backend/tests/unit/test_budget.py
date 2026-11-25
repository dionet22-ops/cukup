"""Unit tests for budget.py."""

import pytest

from app.engine.budget import budget_impact
from app.engine.money import EngineValidationError


def test_under_budget() -> None:
    r = budget_impact(2_400_000, 3_000_000)
    assert (r.remaining, r.over_by) == (600_000, 0)


def test_over_budget() -> None:
    r = budget_impact(3_250_000, 3_000_000)
    assert (r.remaining, r.over_by) == (-250_000, 250_000)


def test_exactly_on_budget() -> None:
    r = budget_impact(3_000_000, 3_000_000)
    assert (r.remaining, r.over_by) == (0, 0)


@pytest.mark.parametrize("args", [(-1, 10), (10, -1)])
def test_negative_rejected(args: tuple[int, int]) -> None:
    with pytest.raises(EngineValidationError):
        budget_impact(*args)


def test_non_int_rejected() -> None:
    with pytest.raises(EngineValidationError):
        budget_impact(10.5, 10)  # type: ignore[arg-type]

