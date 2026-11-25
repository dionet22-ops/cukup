"""tunda.py — Tunda Dulu (wait first): price expressed in hours of work.

No I/O, no framework imports, no floats. Integer arithmetic with `div_round_half_up`.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.engine.money import EngineValidationError, Rupiah, div_round_half_up

MAX_WORK_HOURS_PER_MONTH = 744  # 31 days x 24 h


@dataclass(frozen=True)
class HoursOfWork:
    """A price converted to working time.

    Attributes:
        price:               Item price, Rupiah.
        monthly_income:      Monthly income used, Rupiah.
        work_hours_per_month: Working hours per month used.
        minutes:             div_round_half_up(price * work_hours_per_month * 60, monthly_income).
        hours_rounded:       div_round_half_up(minutes, 60).
    """

    price: Rupiah
    monthly_income: Rupiah
    work_hours_per_month: int
    minutes: int
    hours_rounded: int


def hours_of_work(
    price: Rupiah, monthly_income: Rupiah, work_hours_per_month: int
) -> HoursOfWork:
    """Convert a price to hours of work at the given income.

    Args:
        price:                Item price in Rupiah (non-negative int).
        monthly_income:       Monthly income in Rupiah (positive int).
        work_hours_per_month: Working hours per month (1..744).

    Returns:
        HoursOfWork with minutes and whole hours, both rounded half up.

    Raises:
        EngineValidationError: Non-int values, negative price, income <= 0, hours out of range.
    """
    for name, value in (
        ("price", price),
        ("monthly_income", monthly_income),
        ("work_hours_per_month", work_hours_per_month),
    ):
        if isinstance(value, bool) or not isinstance(value, int):
            raise EngineValidationError(f"tunda: {name} must be an int, got {value!r}")
    if price < 0:
        raise EngineValidationError(f"tunda: price must be non-negative, got {price}")
    if monthly_income <= 0:
        raise EngineValidationError(f"tunda: monthly_income must be positive, got {monthly_income}")
    if not 1 <= work_hours_per_month <= MAX_WORK_HOURS_PER_MONTH:
        raise EngineValidationError(
            f"tunda: work_hours_per_month must be 1..{MAX_WORK_HOURS_PER_MONTH}, "
            f"got {work_hours_per_month}"
        )
    minutes = div_round_half_up(price * work_hours_per_month * 60, monthly_income)
    return HoursOfWork(
        price=price,
        monthly_income=monthly_income,
        work_hours_per_month=work_hours_per_month,
        minutes=minutes,
        hours_rounded=div_round_half_up(minutes, 60),
    )
