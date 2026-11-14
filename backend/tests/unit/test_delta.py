"""Unit tests for delta.py — month-over-month recipe cost change and drivers.

Uses telur_balado with PIHPS-only ingredients at two real price snapshots.

2026-10 prices (from data/prices/nasional/2026-10.json):
    telur_ayam_ras:          29700
    cabai_merah_keriting:    88350
    bawang_merah:            37000
    bawang_putih:            38650
    minyak_goreng_kemasan_1: 24350

2026-11 prices (from data/prices/nasional/2026-11.json):
    telur_ayam_ras:          28900
    cabai_merah_keriting:    99200
    bawang_merah:            43500
    bawang_putih:            40100
    minyak_goreng_kemasan_1: 24900

telur_balado lines (1 adult, portion_factor=1000):
    telur_ayam_ras:          60 g
    cabai_merah_keriting:    20 g
    bawang_merah:            15 g
    bawang_putih:             8 g
    minyak_goreng_kemasan_1: 10 g
"""

from __future__ import annotations

import pytest

from app.engine.costing import RecipeCost, recipe_cost
from app.engine.delta import CostDelta, IngredientContribution, compare
from app.engine.money import EngineValidationError
from app.engine.prices import PriceResolver
from app.engine.units import Commodity, Household, Recipe, RecipeLine

# ---------------------------------------------------------------------------
# Shared fixtures
# ---------------------------------------------------------------------------

SNAPSHOT_2026_10 = {
    "telur_ayam_ras": 29700,
    "cabai_merah_keriting": 88350,
    "bawang_merah": 37000,
    "bawang_putih": 38650,
    "minyak_goreng_kemasan_1": 24350,
}

SNAPSHOT_2026_11 = {
    "telur_ayam_ras": 28900,
    "cabai_merah_keriting": 99200,
    "bawang_merah": 43500,
    "bawang_putih": 40100,
    "minyak_goreng_kemasan_1": 24900,
}

COMMODITIES: dict[str, Commodity] = {
    cid: Commodity(id=cid, name_id=cid, name_en=cid, base_unit="g", category="test")
    for cid in [
        "telur_ayam_ras",
        "cabai_merah_keriting",
        "bawang_merah",
        "bawang_putih",
        "minyak_goreng_kemasan_1",
    ]
}

TELUR_BALADO = Recipe(
    id="telur_balado",
    name_id="Telur Balado",
    name_en="Spicy Scrambled Egg",
    lines=(
        RecipeLine(commodity_id="telur_ayam_ras", qty_base=60),
        RecipeLine(commodity_id="cabai_merah_keriting", qty_base=20),
        RecipeLine(commodity_id="bawang_merah", qty_base=15),
        RecipeLine(commodity_id="bawang_putih", qty_base=8),
        RecipeLine(commodity_id="minyak_goreng_kemasan_1", qty_base=10),
    ),
)

HOUSEHOLD_1_ADULT = Household(
    id="single_adult",
    adults=1,
    children=0,
    child_factor_permille=500,
    province="nasional",
)


def make_resolver(snapshot: dict[str, int]) -> PriceResolver:
    return PriceResolver(
        snapshot_prices=snapshot,
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )


# Build the two cost snapshots once using the engine (not hardcoded totals).
COST_PREV = recipe_cost(TELUR_BALADO, HOUSEHOLD_1_ADULT, COMMODITIES, make_resolver(SNAPSHOT_2026_10))
COST_NOW = recipe_cost(TELUR_BALADO, HOUSEHOLD_1_ADULT, COMMODITIES, make_resolver(SNAPSHOT_2026_11))

RESULT: CostDelta = compare(COST_PREV, COST_NOW)


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------


def test_delta_sum_of_contributions_equals_delta_rupiah() -> None:
    """Σ contributions == delta_rupiah exactly (reconciliation invariant)."""
    total_contrib = sum(d.contribution for d in RESULT.drivers)
    assert total_contrib == RESULT.delta_rupiah


def test_delta_drivers_sorted_by_abs_desc_then_id_asc() -> None:
    """Drivers are sorted by abs(contribution) descending, then commodity_id ascending."""
    for i in range(len(RESULT.drivers) - 1):
        a = RESULT.drivers[i]
        b = RESULT.drivers[i + 1]
        abs_a = abs(a.contribution)
        abs_b = abs(b.contribution)
        # Either abs_a strictly dominates, or they tie and id is sorted ascending.
        assert abs_a > abs_b or (abs_a == abs_b and a.commodity_id <= b.commodity_id)


def test_delta_bps_defined_when_prev_nonzero() -> None:
    """delta_bps is not None when cost_prev > 0."""
    assert RESULT.cost_prev > 0
    assert RESULT.delta_bps is not None


def test_delta_bps_none_when_prev_zero() -> None:
    """delta_bps is None when cost_prev == 0."""
    # Build a RecipeCost with zero total by using a zero-qty line.
    zero_recipe = Recipe(
        id="zero_dish",
        name_id="Zero",
        name_en="Zero",
        lines=(RecipeLine(commodity_id="telur_ayam_ras", qty_base=0),),
    )
    cost_zero = recipe_cost(
        zero_recipe,
        HOUSEHOLD_1_ADULT,
        COMMODITIES,
        make_resolver(SNAPSHOT_2026_10),
    )
    assert cost_zero.total == 0

    cost_some = recipe_cost(
        zero_recipe,
        HOUSEHOLD_1_ADULT,
        COMMODITIES,
        make_resolver(SNAPSHOT_2026_11),
    )

    result = compare(cost_zero, cost_some)
    assert result.delta_bps is None


def test_delta_recipe_id_mismatch_raises() -> None:
    """compare() raises EngineValidationError when recipe_ids differ."""
    other = RecipeCost(
        recipe_id="different_recipe",
        portion_factor_permille=COST_NOW.portion_factor_permille,
        lines=COST_NOW.lines,
        total=COST_NOW.total,
    )
    with pytest.raises(EngineValidationError, match="recipe_ids must match"):
        compare(COST_PREV, other)


def test_delta_direction() -> None:
    """cabai_merah_keriting contribution is positive: price rose from 88350 to 99200."""
    cabai_driver = next(
        d for d in RESULT.drivers if d.commodity_id == "cabai_merah_keriting"
    )
    assert cabai_driver.contribution > 0
