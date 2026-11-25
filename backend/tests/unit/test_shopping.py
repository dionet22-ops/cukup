"""Unit tests for shopping.py — weekly shopping list aggregation.

Prices from data/prices/nasional/2026-11.json (hardcoded, no file I/O):
    telur_ayam_ras:          28900
    cabai_merah_keriting:    99200
    bawang_merah:            43500
    bawang_putih:            40100
    minyak_goreng_kemasan_1: 24900

Recipe lines from data/seed/recipes.json (telur_balado, hardcoded):
    telur_ayam_ras:          60 g
    cabai_merah_keriting:    20 g
    bawang_merah:            15 g
    bawang_putih:             8 g
    minyak_goreng_kemasan_1: 10 g

For 7 slots × telur_balado (1 adult, portion_factor=1000):
    total_qty per commodity:
        telur_ayam_ras:          7 * 60  = 420 g
        cabai_merah_keriting:    7 * 20  = 140 g
        bawang_merah:            7 * 15  = 105 g
        bawang_putih:            7 *  8  =  56 g
        minyak_goreng_kemasan_1: 7 * 10  =  70 g

Expected line costs — quantities summed BEFORE costing (Req 11.5):
    telur_ayam_ras:          div_round_half_up(28900*420*1000, 1_000_000) = 12138
    cabai_merah_keriting:    div_round_half_up(99200*140*1000, 1_000_000) = 13888
    bawang_merah:            div_round_half_up(43500*105*1000, 1_000_000) =  4568  (not 653*7=4571)
    bawang_putih:            div_round_half_up(40100* 56*1000, 1_000_000) =  2246  (not 321*7=2247)
    minyak_goreng_kemasan_1: div_round_half_up(24900* 70*1000, 1_000_000) =  1743
    total: 34583

Note: bawang_merah and bawang_putih differ from 7 × single-slot cost because the
quantities are summed first; the half-unit rounding only occurs once on the aggregate
rather than once per slot.
"""

import pytest

from app.engine.money import EngineValidationError
from app.engine.prices import MissingPriceError, PriceResolver
from app.engine.shopping import ShoppingList, ShoppingLine, shopping_list
from app.engine.planner import SlotAssignment, StapleSetting
from app.engine.units import Commodity, Household, Recipe, RecipeLine

# ---------------------------------------------------------------------------
# Shared fixtures
# ---------------------------------------------------------------------------

SNAPSHOT_2026_11 = {
    "telur_ayam_ras": 28900,
    "cabai_merah_keriting": 99200,
    "bawang_merah": 43500,
    "bawang_putih": 40100,
    "minyak_goreng_kemasan_1": 24900,
}

COMMODITIES: dict[str, Commodity] = {
    "telur_ayam_ras": Commodity(
        id="telur_ayam_ras",
        name_id="Telur Ayam Ras",
        name_en="Chicken Egg",
        base_unit="g",
        category="protein_animal",
    ),
    "cabai_merah_keriting": Commodity(
        id="cabai_merah_keriting",
        name_id="Cabai Merah Keriting",
        name_en="Curly Red Chili",
        base_unit="g",
        category="vegetable",
    ),
    "bawang_merah": Commodity(
        id="bawang_merah",
        name_id="Bawang Merah",
        name_en="Shallot",
        base_unit="g",
        category="vegetable",
    ),
    "bawang_putih": Commodity(
        id="bawang_putih",
        name_id="Bawang Putih",
        name_en="Garlic",
        base_unit="g",
        category="vegetable",
    ),
    "minyak_goreng_kemasan_1": Commodity(
        id="minyak_goreng_kemasan_1",
        name_id="Minyak Goreng Kemasan I",
        name_en="Packaged Cooking Oil I",
        base_unit="g",
        category="oil",
    ),
}

TELUR_BALADO = Recipe(
    id="telur_balado",
    name_id="Telur Balado",
    name_en="Spicy Scrambled Egg",
    servings_ref=1,
    tags=("egg", "spicy"),
    protein_tag="animal",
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

# 7 slots, all telur_balado
WEEK_SLOTS = [
    SlotAssignment(slot_index=i, day=i, recipe_id="telur_balado", cost=0)
    for i in range(7)
]

RECIPES = {"telur_balado": TELUR_BALADO}


def make_resolver(snapshot: dict[str, int] | None = None) -> PriceResolver:
    return PriceResolver(
        snapshot_prices=snapshot if snapshot is not None else SNAPSHOT_2026_11,
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------


def test_shopping_list_total_equals_sum_of_lines() -> None:
    """result.total == sum(l.cost for l in result.lines) exactly (reconciliation)."""
    result = shopping_list(
        week_slots=WEEK_SLOTS,
        recipes=RECIPES,
        staples=(),
        days_in_week=7,
        household=HOUSEHOLD_1_ADULT,
        commodities=COMMODITIES,
        resolver=make_resolver(),
    )
    assert result.total == sum(sl.cost for sl in result.lines)


def test_shopping_list_quantities_aggregated() -> None:
    """Quantities are summed across slots before costing (Req 11.5).

    7 slots × 60 g telur_ayam_ras = 420 g total.
    """
    result = shopping_list(
        week_slots=WEEK_SLOTS,
        recipes=RECIPES,
        staples=(),
        days_in_week=7,
        household=HOUSEHOLD_1_ADULT,
        commodities=COMMODITIES,
        resolver=make_resolver(),
    )
    qty_by_id = {sl.commodity_id: sl.total_qty_base for sl in result.lines}
    assert qty_by_id["telur_ayam_ras"] == 420  # 7 × 60


def test_shopping_list_hand_checked_costs() -> None:
    """Line costs and total match the hand-computed values in the module docstring."""
    result = shopping_list(
        week_slots=WEEK_SLOTS,
        recipes=RECIPES,
        staples=(),
        days_in_week=7,
        household=HOUSEHOLD_1_ADULT,
        commodities=COMMODITIES,
        resolver=make_resolver(),
    )
    cost_by_id = {sl.commodity_id: sl.cost for sl in result.lines}
    assert cost_by_id == {
        "telur_ayam_ras": 12138,
        "cabai_merah_keriting": 13888,
        "bawang_merah": 4568,  # aggregate rounding, not 7 * 653 = 4571
        "bawang_putih": 2246,  # aggregate rounding, not 7 * 321 = 2247
        "minyak_goreng_kemasan_1": 1743,
    }
    assert result.total == 34583


def test_unknown_recipe_raises_validation_error() -> None:
    bad_slots = [SlotAssignment(slot_index=0, day=0, recipe_id="nope", cost=0)]
    with pytest.raises(EngineValidationError):
        shopping_list(
            week_slots=bad_slots,
            recipes=RECIPES,
            staples=(),
            days_in_week=7,
            household=HOUSEHOLD_1_ADULT,
            commodities=COMMODITIES,
            resolver=make_resolver(),
        )


def test_non_positive_days_raises_validation_error() -> None:
    with pytest.raises(EngineValidationError):
        shopping_list(
            week_slots=WEEK_SLOTS,
            recipes=RECIPES,
            staples=(),
            days_in_week=0,
            household=HOUSEHOLD_1_ADULT,
            commodities=COMMODITIES,
            resolver=make_resolver(),
        )


def test_shopping_list_sorted_by_commodity_id() -> None:
    """Lines are sorted ascending by commodity_id."""
    result = shopping_list(
        week_slots=WEEK_SLOTS,
        recipes=RECIPES,
        staples=(),
        days_in_week=7,
        household=HOUSEHOLD_1_ADULT,
        commodities=COMMODITIES,
        resolver=make_resolver(),
    )
    ids = [sl.commodity_id for sl in result.lines]
    assert ids == sorted(ids)


def test_staples_included_in_quantities() -> None:
    """A daily staple appears in the list with qty = qty_per_day * days_in_week.

    beras_medium_1 at 150 g/day × 7 days = 1050 g.
    """
    beras_commodity = Commodity(
        id="beras_medium_1",
        name_id="Beras Medium",
        name_en="Medium Rice",
        base_unit="g",
        category="carbohydrate",
    )
    commodities_with_beras = {**COMMODITIES, "beras_medium_1": beras_commodity}
    snapshot_with_beras = {**SNAPSHOT_2026_11, "beras_medium_1": 15000}

    staples = (StapleSetting(commodity_id="beras_medium_1", qty_base_per_portion_per_day=150),)

    result = shopping_list(
        week_slots=WEEK_SLOTS,
        recipes=RECIPES,
        staples=staples,
        days_in_week=7,
        household=HOUSEHOLD_1_ADULT,
        commodities=commodities_with_beras,
        resolver=make_resolver(snapshot=snapshot_with_beras),
    )

    qty_by_id = {sl.commodity_id: sl.total_qty_base for sl in result.lines}
    assert "beras_medium_1" in qty_by_id
    assert qty_by_id["beras_medium_1"] == 1050  # 150 * 7


def test_missing_price_raises() -> None:
    """A commodity with no price in the resolver raises MissingPriceError."""
    # Resolver with empty snapshot — no prices at all
    resolver_no_prices = PriceResolver(
        snapshot_prices={},
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )
    with pytest.raises(MissingPriceError):
        shopping_list(
            week_slots=WEEK_SLOTS,
            recipes=RECIPES,
            staples=(),
            days_in_week=7,
            household=HOUSEHOLD_1_ADULT,
            commodities=COMMODITIES,
            resolver=resolver_no_prices,
        )
