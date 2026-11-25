"""dompet.py — Household wallet: envelopes and Breathing Room (ruang napas).

No I/O, no framework imports, no floats. All money is integer Rupiah.

Breathing Room = income - fixed_installments - sum(envelopes). It is signed: a negative value
means commitments exceed income, reported as `over_by`. The food spend is split into two
envelopes: `lauk_sayur` (dishes and staples, the planner's spend) and `makan_lainnya` (the rest
of the food budget, outside the lauk & sayur envelope).
"""

from __future__ import annotations

from dataclasses import dataclass

from app.engine.money import EngineValidationError, Rupiah

BASIS_EXACT = "exact"
BASIS_CONSERVATIVE = "conservative"

ENVELOPE_LAUK_SAYUR = "lauk_sayur"
ENVELOPE_OTHER_FOOD = "makan_lainnya"


@dataclass(frozen=True)
class Envelope:
    """A named monthly spending envelope.

    Attributes:
        id:     Stable identifier, unique within one calculation.
        amount: Rupiah, non-negative.
    """

    id: str
    amount: Rupiah


@dataclass(frozen=True)
class BreathingRoom:
    """Income left after fixed installments and envelopes.

    Attributes:
        income:             Monthly income used (Rupiah).
        fixed_installments: Monthly fixed installments used (Rupiah).
        envelopes:          Envelopes sorted by id.
        envelopes_total:    Sum of envelope amounts (Rupiah).
        remaining:          income - fixed_installments - envelopes_total (signed Rupiah).
        over_by:            max(0, -remaining) (Rupiah).
        basis:              "exact" or "conservative" (income low bound, installments high bound).
    """

    income: Rupiah
    fixed_installments: Rupiah
    envelopes: tuple[Envelope, ...]
    envelopes_total: Rupiah
    remaining: int
    over_by: Rupiah
    basis: str


def _money(name: str, value: object) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise EngineValidationError(f"dompet: {name} must be an int, got {value!r}")
    if value < 0:
        raise EngineValidationError(f"dompet: {name} must be non-negative, got {value}")
    return value


def breathing_room(
    income: Rupiah,
    fixed_installments: Rupiah,
    envelopes: tuple[Envelope, ...] | list[Envelope],
    basis: str = BASIS_EXACT,
) -> BreathingRoom:
    """Compute Breathing Room.

    Args:
        income:             Monthly income, Rupiah (non-negative int).
        fixed_installments: Monthly fixed installments, Rupiah (non-negative int).
        envelopes:          Envelopes with unique ids and non-negative Rupiah amounts.
        basis:              "exact" or "conservative" label carried to the result.

    Returns:
        BreathingRoom with remaining = income - fixed_installments - sum(envelopes).

    Raises:
        EngineValidationError: Negative or non-int money, duplicate envelope ids, bad basis.
    """
    _money("income", income)
    _money("fixed_installments", fixed_installments)
    if basis not in (BASIS_EXACT, BASIS_CONSERVATIVE):
        raise EngineValidationError(f"dompet: unknown basis {basis!r}")
    seen: set[str] = set()
    for envelope in envelopes:
        _money(f"envelope '{envelope.id}'", envelope.amount)
        if envelope.id in seen:
            raise EngineValidationError(f"dompet: duplicate envelope id '{envelope.id}'")
        seen.add(envelope.id)

    ordered = tuple(sorted(envelopes, key=lambda e: e.id))
    envelopes_total = sum(e.amount for e in ordered)
    remaining = income - fixed_installments - envelopes_total
    return BreathingRoom(
        income=income,
        fixed_installments=fixed_installments,
        envelopes=ordered,
        envelopes_total=envelopes_total,
        remaining=remaining,
        over_by=max(0, -remaining),
        basis=basis,
    )


def food_envelopes(
    food_budget: Rupiah, lauk_sayur_envelope: Rupiah, lauk_sayur_spend: Rupiah
) -> tuple[Envelope, ...]:
    """Split food spending into the two envelopes used by Breathing Room.

    Args:
        food_budget:         Total monthly food budget, Rupiah.
        lauk_sayur_envelope: Part of the food budget reserved for dishes and staples, Rupiah.
        lauk_sayur_spend:    Planned dishes-and-staples spend (plan total), Rupiah.

    Returns:
        (lauk_sayur = lauk_sayur_spend, makan_lainnya = food_budget - lauk_sayur_envelope),
        sorted by id.

    Raises:
        EngineValidationError: If lauk_sayur_envelope > food_budget, or any value is invalid.
    """
    _money("food_budget", food_budget)
    _money("lauk_sayur_envelope", lauk_sayur_envelope)
    _money("lauk_sayur_spend", lauk_sayur_spend)
    if lauk_sayur_envelope > food_budget:
        raise EngineValidationError(
            f"dompet: lauk_sayur_envelope {lauk_sayur_envelope} exceeds food_budget {food_budget}"
        )
    return (
        Envelope(ENVELOPE_LAUK_SAYUR, lauk_sayur_spend),
        Envelope(ENVELOPE_OTHER_FOOD, food_budget - lauk_sayur_envelope),
    )


def breathing_room_from_ranges(
    income_low: Rupiah,
    income_high: Rupiah,
    installments_low: Rupiah,
    installments_high: Rupiah,
    envelopes: tuple[Envelope, ...] | list[Envelope],
) -> BreathingRoom:
    """Breathing Room from income and installment ranges, using conservative bounds.

    Args:
        income_low, income_high:           Income range, Rupiah (low <= high).
        installments_low, installments_high: Installment range, Rupiah (low <= high).
        envelopes:                          Envelopes as in `breathing_room`.

    Returns:
        BreathingRoom computed with income_low and installments_high. `basis` is "exact" when
        both ranges are single values, otherwise "conservative".

    Raises:
        EngineValidationError: If a range is inverted or any value is invalid.
    """
    _money("income_low", income_low)
    _money("income_high", income_high)
    _money("installments_low", installments_low)
    _money("installments_high", installments_high)
    if income_low > income_high:
        raise EngineValidationError("dompet: income_low must be <= income_high")
    if installments_low > installments_high:
        raise EngineValidationError("dompet: installments_low must be <= installments_high")
    exact = income_low == income_high and installments_low == installments_high
    return breathing_room(
        income_low,
        installments_high,
        envelopes,
        BASIS_EXACT if exact else BASIS_CONSERVATIVE,
    )
