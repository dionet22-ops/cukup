"""Unit tests for dompet.py (Breathing Room).

Hand-checked demo numbers: income 20.000.000, installments 4.000.000, food budget 3.000.000,
lauk & sayur envelope 1.300.000 => makan_lainnya 1.700.000.
    before plan changes: lauk_sayur spend 1.391.358 -> envelopes 3.091.358 -> remaining 12.908.642
    after plan changes:  lauk_sayur spend 1.242.402 -> envelopes 2.942.402 -> remaining 13.057.598
    difference 148.956 equals the plan savings.
"""

import pytest

from app.engine.dompet import (
    Envelope,
    breathing_room,
    breathing_room_from_ranges,
    food_envelopes,
)
from app.engine.money import EngineValidationError


def test_food_envelopes_split() -> None:
    assert food_envelopes(3_000_000, 1_300_000, 1_391_358) == (
        Envelope("lauk_sayur", 1_391_358),
        Envelope("makan_lainnya", 1_700_000),
    )


def test_demo_breathing_room_before_and_after() -> None:
    before = breathing_room(20_000_000, 4_000_000, food_envelopes(3_000_000, 1_300_000, 1_391_358))
    after = breathing_room(20_000_000, 4_000_000, food_envelopes(3_000_000, 1_300_000, 1_242_402))
    assert (before.envelopes_total, before.remaining, before.over_by) == (3_091_358, 12_908_642, 0)
    assert (after.envelopes_total, after.remaining, after.over_by) == (2_942_402, 13_057_598, 0)
    assert after.remaining - before.remaining == 148_956
    assert before.basis == "exact"


def test_negative_remaining_reports_over_by() -> None:
    result = breathing_room(5_000_000, 4_000_000, [Envelope("a", 2_000_000)])
    assert (result.remaining, result.over_by) == (-1_000_000, 1_000_000)


def test_exactly_zero_remaining() -> None:
    result = breathing_room(6_000_000, 4_000_000, [Envelope("a", 2_000_000)])
    assert (result.remaining, result.over_by) == (0, 0)


def test_envelopes_sorted_by_id() -> None:
    result = breathing_room(10, 0, [Envelope("b", 1), Envelope("a", 2)])
    assert [e.id for e in result.envelopes] == ["a", "b"]


def test_no_envelopes() -> None:
    result = breathing_room(10, 3, [])
    assert (result.envelopes_total, result.remaining) == (0, 7)


@pytest.mark.parametrize(
    "args",
    [
        (-1, 0, []),
        (0, -1, []),
        (1.5, 0, []),
        (True, 0, []),
        (10, 0, [Envelope("a", -1)]),
        (10, 0, [Envelope("a", 1), Envelope("a", 2)]),
    ],
)
def test_invalid_inputs_raise(args: tuple) -> None:
    with pytest.raises(EngineValidationError):
        breathing_room(*args)


def test_unknown_basis_raises() -> None:
    with pytest.raises(EngineValidationError):
        breathing_room(10, 0, [], basis="optimistic")


def test_food_envelope_larger_than_budget_raises() -> None:
    with pytest.raises(EngineValidationError):
        food_envelopes(1_000_000, 1_000_001, 0)


@pytest.mark.parametrize("args", [(-1, 0, 0), (0, -1, 0), (0, 0, -1)])
def test_food_envelopes_negative_raises(args: tuple) -> None:
    with pytest.raises(EngineValidationError):
        food_envelopes(*args)


def test_ranges_use_conservative_bounds() -> None:
    envelopes = [Envelope("food", 3_000_000)]
    result = breathing_room_from_ranges(18_000_000, 22_000_000, 3_500_000, 4_500_000, envelopes)
    assert result.income == 18_000_000
    assert result.fixed_installments == 4_500_000
    assert result.remaining == 18_000_000 - 4_500_000 - 3_000_000
    assert result.basis == "conservative"


def test_single_value_ranges_are_exact() -> None:
    result = breathing_room_from_ranges(20_000_000, 20_000_000, 4_000_000, 4_000_000, [])
    assert (result.remaining, result.basis) == (16_000_000, "exact")


def test_one_wide_range_is_conservative() -> None:
    assert breathing_room_from_ranges(10, 10, 1, 2, []).basis == "conservative"


@pytest.mark.parametrize("args", [(5, 4, 0, 0), (0, 0, 5, 4), (-1, 0, 0, 0)])
def test_inverted_or_negative_ranges_raise(args: tuple) -> None:
    with pytest.raises(EngineValidationError):
        breathing_room_from_ranges(*args, [])
