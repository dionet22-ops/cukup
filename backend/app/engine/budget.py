"""budget.py — Budget impact of a plan against a food envelope.

No I/O, no framework imports, no floats. Breathing Room lives in `dompet.py` and hours of work
in `tunda.py`.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.engine.money import EngineValidationError, Rupiah


@dataclass(frozen=True)
class BudgetImpact:
    """Plan total against a food envelope.

    Attributes:
        plan_total:    Plan cost (Rupiah, non-negative).
        food_envelope: Monthly food budget (Rupiah, non-negative).
        remaining:     food_envelope - plan_total (signed; negative when over budget).
        over_by:       max(0, plan_total - food_envelope).
    """

    plan_total: Rupiah
    food_envelope: Rupiah
    remaining: int
    over_by: Rupiah


def budget_impact(plan_total: Rupiah, food_envelope: Rupiah) -> BudgetImpact:
    """Compute remaining and over_by for a plan against a food envelope.

    Args:
        plan_total:    Plan cost in Rupiah (non-negative int).
        food_envelope: Monthly food budget in Rupiah (non-negative int).

    Returns:
        BudgetImpact where remaining = food_envelope - plan_total (may be negative) and
        over_by = max(0, plan_total - food_envelope).

    Raises:
        EngineValidationError: If either argument is negative or not an int.
    """
    for name, value in (("plan_total", plan_total), ("food_envelope", food_envelope)):
        if isinstance(value, bool) or not isinstance(value, int):
            raise EngineValidationError(f"budget_impact: {name} must be an int, got {value!r}")
        if value < 0:
            raise EngineValidationError(f"budget_impact: {name} must be non-negative, got {value}")

    return BudgetImpact(
        plan_total=plan_total,
        food_envelope=food_envelope,
        remaining=food_envelope - plan_total,
        over_by=max(0, plan_total - food_envelope),
    )

