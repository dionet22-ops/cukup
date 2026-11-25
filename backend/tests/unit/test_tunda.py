"""Unit tests for tunda.py (hours of work).

Hand-checked (income 20.000.000, 173 hours per month):
    price 1.000.000: minutes = 1.000.000*173*60/20.000.000 = 519 exactly; hours = 519/60 = 8,65 -> 9
    price 3.500.000: 36.330.000.000/20.000.000 = 1816,5 -> 1817 minutes (half up); hours 30,28 -> 30
"""

import pytest

from app.engine.money import EngineValidationError
from app.engine.tunda import hours_of_work


def test_one_million_at_demo_income() -> None:
    result = hours_of_work(1_000_000, 20_000_000, 173)
    assert (result.minutes, result.hours_rounded) == (519, 9)


def test_half_up_on_minutes() -> None:
    result = hours_of_work(3_500_000, 20_000_000, 173)
    assert (result.minutes, result.hours_rounded) == (1817, 30)


def test_price_equal_to_income_is_a_full_month_of_work() -> None:
    result = hours_of_work(20_000_000, 20_000_000, 173)
    assert (result.minutes, result.hours_rounded) == (173 * 60, 173)


def test_zero_price() -> None:
    result = hours_of_work(0, 20_000_000, 173)
    assert (result.minutes, result.hours_rounded) == (0, 0)


def test_hours_round_half_up() -> None:
    assert hours_of_work(1, 2, 1).minutes == 30
    assert hours_of_work(1, 2, 1).hours_rounded == 1  # 0,5 h rounds up


def test_inputs_echoed() -> None:
    result = hours_of_work(5, 10, 40)
    assert (result.price, result.monthly_income, result.work_hours_per_month) == (5, 10, 40)


@pytest.mark.parametrize(
    "args",
    [
        (-1, 10, 173),
        (1, 0, 173),
        (1, -5, 173),
        (1, 10, 0),
        (1, 10, 745),
        (1.5, 10, 173),
        (1, 10.0, 173),
        (1, 10, True),
    ],
)
def test_invalid_inputs_raise(args: tuple) -> None:
    with pytest.raises(EngineValidationError):
        hours_of_work(*args)


def test_boundaries_accepted() -> None:
    assert hours_of_work(1, 1, 1).minutes == 60
    assert hours_of_work(1, 1, 744).minutes == 744 * 60
