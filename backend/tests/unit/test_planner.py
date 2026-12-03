"""Unit tests for planner.py.

Fixtures use two minimal recipes built entirely from PIHPS-covered commodities
so no MissingPriceError can occur:

  recipe_a ("aa_telur_balado"):
      telur_ayam_ras          60 g  @ 28900 → 1734
      cabai_merah_keriting    20 g  @ 99200 → 1984
      bawang_merah            15 g  @ 43500 →  653  (div_round_half_up(43500*15*1000,1e6))
      bawang_putih             8 g  @ 40100 →  321
      minyak_goreng_kemasan_1 10 g  @ 24900 →  249
      total (1 adult)                        4941

  recipe_b ("bb_cah_bawang"):
      bawang_merah            30 g  @ 43500 →  1305
      bawang_putih            15 g  @ 40100 →   602  (div_round_half_up(40100*15*1000,1e6))
      minyak_goreng_kemasan_1 20 g  @ 24900 →   498
      total (1 adult)                          2405

Recipes are named "aa_..." and "bb_..." so "aa_telur_balado" < "bb_cah_bawang" and
the sorted rotation order is deterministic.

All prices from data/prices/nasional/2026-11.json (hardcoded, no file I/O).
Both recipes have protein_tag="animal" to allow dish_replace candidates.
"""

from __future__ import annotations

import pytest

from app.engine.money import div_round_half_up
from app.engine.planner import (
    PlanRequest,
    StapleSetting,
    plan,
)
from app.engine.prices import PriceResolver
from app.engine.units import Commodity, Household, Recipe, RecipeLine, SwapRule

# ---------------------------------------------------------------------------
# Shared fixtures
# ---------------------------------------------------------------------------

SNAPSHOT_2026_11 = {
    "telur_ayam_ras": 28900,
    "cabai_merah_keriting": 99200,
    "bawang_merah": 43500,
    "bawang_putih": 40100,
    "minyak_goreng_kemasan_1": 24900,
    "gula_pasir_lokal": 17200,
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
    "gula_pasir_lokal": Commodity(
        id="gula_pasir_lokal",
        name_id="Gula Pasir Lokal",
        name_en="Local White Sugar",
        base_unit="g",
        category="condiment",
    ),
}

# recipe_a is more expensive; sorted id "aa_telur_balado" < "bb_cah_bawang"
RECIPE_A = Recipe(
    id="aa_telur_balado",
    name_id="Telur Balado",
    name_en="Spicy Egg",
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
# Cost for 1 adult: 1734+1984+653+321+249 = 4941

RECIPE_B = Recipe(
    id="bb_cah_bawang",
    name_id="Cah Bawang",
    name_en="Stir-fried Onion",
    servings_ref=1,
    tags=("vegetable",),
    protein_tag="animal",  # same protein_tag so dish_replace is eligible
    lines=(
        RecipeLine(commodity_id="bawang_merah", qty_base=30),
        RecipeLine(commodity_id="bawang_putih", qty_base=15),
        RecipeLine(commodity_id="minyak_goreng_kemasan_1", qty_base=20),
    ),
)
# Cost for 1 adult:
#   bawang_merah:  div_round_half_up(43500*30*1000, 1_000_000) = 1305
#   bawang_putih:  div_round_half_up(40100*15*1000, 1_000_000) = 602 (601500 → 602 rounding)
#   minyak:        div_round_half_up(24900*20*1000, 1_000_000) = 498
#   total = 2405

HOUSEHOLD_1_ADULT = Household(
    id="single",
    adults=1,
    children=0,
    child_factor_permille=500,
    province="nasional",
)


def make_resolver(snapshot: dict[str, int] | None = None) -> PriceResolver:
    return PriceResolver(
        snapshot_prices=snapshot or SNAPSHOT_2026_11,
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )


def base_request(
    *,
    days: int = 7,
    slots_per_day: int = 1,
    max_per_week: int = 7,
    budget: int = 10_000_000,
    favorites: tuple[Recipe, ...] = (RECIPE_A, RECIPE_B),
    swap_rules: tuple[SwapRule, ...] = (),
    staples: tuple[StapleSetting, ...] = (),
) -> PlanRequest:
    return PlanRequest(
        household=HOUSEHOLD_1_ADULT,
        favorites=favorites,
        swap_rules=swap_rules,
        commodities=COMMODITIES,
        resolver=make_resolver(),
        budget=budget,
        days=days,
        slots_per_day=slots_per_day,
        max_per_week=max_per_week,
        staples=staples,
    )


# ---------------------------------------------------------------------------
# 1. Baseline within budget → no changes
# ---------------------------------------------------------------------------


def test_baseline_within_budget_no_changes() -> None:
    """budget=10_000_000 is far above any 7-slot plan → 0 changes, feasible."""
    result = plan(base_request(budget=10_000_000))
    assert result.feasible is True
    assert len(result.changes) == 0
    assert result.shortfall == 0


# ---------------------------------------------------------------------------
# 2. All slots filled
# ---------------------------------------------------------------------------


def test_all_slots_filled() -> None:
    """len(result.slots) == days * slots_per_day for various combinations."""
    for days, spd in [(7, 1), (7, 2), (14, 1), (1, 3)]:
        result = plan(base_request(days=days, slots_per_day=spd))
        assert len(result.slots) == days * spd, f"failed for days={days} spd={spd}"


# ---------------------------------------------------------------------------
# 3. Total reconciliation (no staples)
# ---------------------------------------------------------------------------


def test_total_equals_sum_of_slots_plus_staples_no_staples() -> None:
    """result.total == sum(s.cost for s in result.slots) when staples is empty."""
    result = plan(base_request(days=7, slots_per_day=1, staples=()))
    assert result.total == sum(s.cost for s in result.slots)


# ---------------------------------------------------------------------------
# 4. Infeasible plan → feasible=False, shortfall > 0
# ---------------------------------------------------------------------------


def test_infeasible_plan_has_shortfall() -> None:
    """budget=1 is always below any 7-day plan → infeasible with positive shortfall."""
    result = plan(base_request(budget=1))
    assert result.feasible is False
    assert result.shortfall > 0
    assert result.shortfall == result.total - 1


# ---------------------------------------------------------------------------
# 5. All applied changes have positive savings
# ---------------------------------------------------------------------------


def test_changes_have_positive_savings() -> None:
    """Every applied change must report savings > 0."""
    # Use a low budget to force changes (needs at least some candidates)
    # With a swap rule that makes recipe_a cheaper:
    # Swap cabai_merah_keriting → gula_pasir_lokal at ratio 500‰ (half quantity)
    swap = SwapRule(
        id="test_swap",
        from_commodity="cabai_merah_keriting",
        to_commodity="gula_pasir_lokal",
        ratio_permille=500,
        applies_to_tags=(),  # applies to all recipes
        flavor_note_id="Kurang pedas",
        flavor_note_en="Less spicy",
    )
    # cabai cost: 1984
    # after swap: gula cost = div_round_half_up(17200 * 10 * 1000, 1_000_000) = 172
    # savings per slot = 1984 - 172 = 1812
    # 7 slots: recipe_a appears ~half the slots; set low budget to force action
    result = plan(
        base_request(
            budget=1,
            days=7,
            slots_per_day=1,
            swap_rules=(swap,),
        )
    )
    for change in result.changes:
        assert change.savings > 0, f"Change {change.action_id} has non-positive savings"


def test_swap_change_reports_affected_meals_and_days() -> None:
    """polish-v2 6.4: a swap's affected meal count and day range match the slots it changed."""
    swap = SwapRule(
        id="test_swap",
        from_commodity="cabai_merah_keriting",
        to_commodity="gula_pasir_lokal",
        ratio_permille=500,
        applies_to_tags=(),
        flavor_note_id="Kurang pedas",
        flavor_note_en="Less spicy",
    )
    result = plan(base_request(budget=1, days=7, slots_per_day=1, swap_rules=(swap,)))
    swaps = [c for c in result.changes if c.kind == "swap"]
    assert swaps
    for change in swaps:
        # Counted when the swap was applied; a later replace may have reassigned some slots.
        assert 1 <= change.affected_meals <= 7
        assert change.first_day is not None and change.last_day is not None
        assert 0 <= change.first_day <= change.last_day <= 6
        # The swap still sits on every slot that kept the swapped recipe.
        kept = [
            s.day
            for s in result.slots
            if s.recipe_id == change.recipe_id and s.swap_rule_id == change.rule_id
        ]
        assert len(kept) <= change.affected_meals
        assert all(change.first_day <= d <= change.last_day for d in kept)
    for change in result.changes:
        if change.kind == "replace":
            assert change.affected_meals == 1
            assert change.first_day == change.last_day


# ---------------------------------------------------------------------------
# 6. Slot rotation is stable and deterministic
# ---------------------------------------------------------------------------


def test_slot_rotation_stable_order() -> None:
    """With max_per_week=7 (no cap), 2 recipes, 4 slots rotate [a,b,a,b,...].

    sorted(favorites, key=id): "aa_telur_balado" < "bb_cah_bawang"
    So slot 0 → aa, slot 1 → bb, slot 2 → aa, slot 3 → bb.
    """
    result = plan(base_request(days=4, slots_per_day=1, max_per_week=7))
    recipe_ids = [s.recipe_id for s in result.slots]
    assert recipe_ids == [
        "aa_telur_balado",
        "bb_cah_bawang",
        "aa_telur_balado",
        "bb_cah_bawang",
    ]


# ---------------------------------------------------------------------------
# 7. Single-recipe plan fills every slot with that recipe
# ---------------------------------------------------------------------------


def test_single_recipe_fills_all_slots() -> None:
    """When favorites has exactly 1 recipe, every slot gets that recipe."""
    result = plan(
        base_request(
            days=5,
            slots_per_day=2,
            favorites=(RECIPE_B,),
            max_per_week=14,  # no cap
        )
    )
    assert all(s.recipe_id == "bb_cah_bawang" for s in result.slots)


# ---------------------------------------------------------------------------
# 8. max_per_week=1 forces alternation across the same week
# ---------------------------------------------------------------------------


def test_max_per_week_enforced() -> None:
    """With max_per_week=1 and 2 recipes over 2 days, each recipe appears exactly once."""
    result = plan(
        base_request(
            days=2,
            slots_per_day=1,
            favorites=(RECIPE_A, RECIPE_B),
            max_per_week=1,
        )
    )
    # Week 0: 2 slots (days 0-1). Each recipe appears at most once.
    recipe_ids = [s.recipe_id for s in result.slots]
    assert len(set(recipe_ids)) == 2
    assert recipe_ids[0] != recipe_ids[1]


# ---------------------------------------------------------------------------
# 9. Staple cost adds to total
# ---------------------------------------------------------------------------


def test_staple_cost_adds_to_total() -> None:
    """result.total == sum(slot.cost) + daily_staple_cost * days when staples present."""
    # rice staple: 500 g/day at beras price (not in snapshot, use user override)
    beras_price = 15000  # Rp 15000/kg
    resolver_with_beras = PriceResolver(
        snapshot_prices={**SNAPSHOT_2026_11, "beras_medium": beras_price},
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )
    commodities_with_beras = {
        **COMMODITIES,
        "beras_medium": Commodity(
            id="beras_medium",
            name_id="Beras Medium",
            name_en="Medium Rice",
            base_unit="g",
            category="staple",
        ),
    }
    staple = StapleSetting(
        commodity_id="beras_medium",
        qty_base_per_portion_per_day=500,  # 500 g per adult per day
    )
    # daily_staple_cost = div_round_half_up(15000 * 500 * 1000, 1000 * 1000)
    # = div_round_half_up(7_500_000_000, 1_000_000) = 7500
    expected_daily_staple = div_round_half_up(beras_price * 500 * 1000, 1000 * 1000)

    req = PlanRequest(
        household=HOUSEHOLD_1_ADULT,
        favorites=(RECIPE_A, RECIPE_B),
        swap_rules=(),
        commodities=commodities_with_beras,
        resolver=resolver_with_beras,
        budget=10_000_000,
        days=7,
        slots_per_day=1,
        max_per_week=7,
        staples=(staple,),
    )
    result = plan(req)
    expected_total = sum(s.cost for s in result.slots) + expected_daily_staple * 7
    assert result.total == expected_total


# ---------------------------------------------------------------------------
# 10. EngineValidationError on bad inputs
# ---------------------------------------------------------------------------


def test_empty_favorites_raises() -> None:
    """Empty favorites tuple raises EngineValidationError."""
    from app.engine.money import EngineValidationError

    with pytest.raises(EngineValidationError, match="favorites"):
        plan(base_request(favorites=()))


def test_zero_days_raises() -> None:
    """days=0 raises EngineValidationError."""
    from app.engine.money import EngineValidationError

    with pytest.raises(EngineValidationError, match="days"):
        plan(base_request(days=0))
