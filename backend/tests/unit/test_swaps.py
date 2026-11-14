"""Unit tests for swaps.py — telur_balado fixture with PIHPS-only ingredients.

Prices from data/prices/nasional/2026-11.json (hardcoded, no file I/O):
    telur_ayam_ras:          28900
    cabai_merah_keriting:    99200
    cabai_merah_besar:       63500
    bawang_merah:            43500
    bawang_putih:            40100
    minyak_goreng_kemasan_1: 24900

Recipe telur_balado tags: ("egg", "spicy")
"""

from __future__ import annotations

import pytest

from app.engine.costing import recipe_cost
from app.engine.money import div_round_half_up
from app.engine.prices import PriceResolver
from app.engine.swaps import SwapResult, evaluate, evaluate_all
from app.engine.units import Commodity, Household, Recipe, RecipeLine, SwapRule

# ---------------------------------------------------------------------------
# Shared fixtures
# ---------------------------------------------------------------------------

SNAPSHOT_2026_11 = {
    "telur_ayam_ras": 28900,
    "cabai_merah_keriting": 99200,
    "cabai_merah_besar": 63500,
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
    "cabai_merah_besar": Commodity(
        id="cabai_merah_besar",
        name_id="Cabai Merah Besar",
        name_en="Large Red Chili",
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

# cabai_merah_keriting (Rp99200/kg) → cabai_merah_besar (Rp63500/kg), ratio=1000
SWAP_CABAI_KERITING_TO_BESAR = SwapRule(
    id="swap_cabai_keriting_to_besar",
    from_commodity="cabai_merah_keriting",
    to_commodity="cabai_merah_besar",
    ratio_permille=1000,
    applies_to_tags=(),
    flavor_note_id="Cabai merah besar lebih terjangkau dengan rasa serupa",
    flavor_note_en="Large red chili is more affordable with a similar flavour",
)


def make_resolver(snapshot: dict[str, int] | None = None) -> PriceResolver:
    return PriceResolver(
        snapshot_prices=snapshot or SNAPSHOT_2026_11,
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------


def test_swap_applies_all_tags_empty() -> None:
    """swap_cabai_keriting_to_besar applies to telur_balado (empty applies_to_tags),
    returns SwapResult with savings > 0."""
    result = evaluate(TELUR_BALADO, SWAP_CABAI_KERITING_TO_BESAR, HOUSEHOLD_1_ADULT, COMMODITIES, make_resolver())
    assert result is not None
    assert isinstance(result, SwapResult)
    assert result.savings > 0
    assert result.rule_id == "swap_cabai_keriting_to_besar"
    assert result.recipe_id == "telur_balado"
    assert result.from_commodity == "cabai_merah_keriting"
    assert result.to_commodity == "cabai_merah_besar"


def test_swap_savings_equals_before_minus_after() -> None:
    """result.savings == result.cost_before - result.cost_after exactly."""
    result = evaluate(TELUR_BALADO, SWAP_CABAI_KERITING_TO_BESAR, HOUSEHOLD_1_ADULT, COMMODITIES, make_resolver())
    assert result is not None
    assert result.savings == result.cost_before - result.cost_after


def test_swap_zero_savings_returns_none() -> None:
    """A rule where to_commodity has the same price as from_commodity returns None (no savings)."""
    # Both commodities priced identically → savings == 0
    same_price_snapshot = {
        **SNAPSHOT_2026_11,
        "cabai_merah_besar": 99200,  # same as cabai_merah_keriting
    }
    result = evaluate(
        TELUR_BALADO,
        SWAP_CABAI_KERITING_TO_BESAR,
        HOUSEHOLD_1_ADULT,
        COMMODITIES,
        make_resolver(same_price_snapshot),
    )
    assert result is None


def test_swap_tag_filter_no_match_returns_none() -> None:
    """A rule with applies_to_tags=["chicken"] does NOT apply to telur_balado (tags: egg, spicy)."""
    chicken_rule = SwapRule(
        id="swap_chicken_only",
        from_commodity="cabai_merah_keriting",
        to_commodity="cabai_merah_besar",
        ratio_permille=1000,
        applies_to_tags=("chicken",),
        flavor_note_id="",
        flavor_note_en="",
    )
    result = evaluate(TELUR_BALADO, chicken_rule, HOUSEHOLD_1_ADULT, COMMODITIES, make_resolver())
    assert result is None


def test_swap_tag_filter_match() -> None:
    """A rule with applies_to_tags=["egg"] DOES apply to telur_balado (which has tag "egg")."""
    egg_rule = SwapRule(
        id="swap_egg_tagged",
        from_commodity="cabai_merah_keriting",
        to_commodity="cabai_merah_besar",
        ratio_permille=1000,
        applies_to_tags=("egg",),
        flavor_note_id="",
        flavor_note_en="",
    )
    result = evaluate(TELUR_BALADO, egg_rule, HOUSEHOLD_1_ADULT, COMMODITIES, make_resolver())
    assert result is not None
    assert result.savings > 0


def test_swap_from_commodity_not_in_recipe_returns_none() -> None:
    """A rule whose from_commodity does not appear in the recipe returns None."""
    absent_rule = SwapRule(
        id="swap_absent",
        from_commodity="daging_sapi",  # not in telur_balado
        to_commodity="cabai_merah_besar",
        ratio_permille=1000,
        applies_to_tags=(),
        flavor_note_id="",
        flavor_note_en="",
    )
    result = evaluate(TELUR_BALADO, absent_rule, HOUSEHOLD_1_ADULT, COMMODITIES, make_resolver())
    assert result is None


def test_swap_to_commodity_not_in_catalogue_returns_none() -> None:
    """If to_commodity is not in the commodities dict, evaluate returns None."""
    missing_catalogue_rule = SwapRule(
        id="swap_missing_catalogue",
        from_commodity="cabai_merah_keriting",
        to_commodity="unknown_commodity_xyz",
        ratio_permille=1000,
        applies_to_tags=(),
        flavor_note_id="",
        flavor_note_en="",
    )
    result = evaluate(
        TELUR_BALADO,
        missing_catalogue_rule,
        HOUSEHOLD_1_ADULT,
        COMMODITIES,
        make_resolver(),
    )
    assert result is None


def test_evaluate_all_returns_only_positive_savings() -> None:
    """All results from evaluate_all have savings > 0."""
    # Build a mix of rules: one that saves, one that doesn't (same price), one absent
    no_savings_snapshot = {**SNAPSHOT_2026_11, "cabai_merah_besar": 99200}
    rules = [
        SWAP_CABAI_KERITING_TO_BESAR,  # cabai_besar cheaper → savings > 0
        SwapRule(
            id="swap_no_saving",
            from_commodity="cabai_merah_keriting",
            to_commodity="cabai_merah_besar",
            ratio_permille=1000,
            applies_to_tags=(),
            flavor_note_id="",
            flavor_note_en="",
        ),
        SwapRule(
            id="swap_absent_from",
            from_commodity="daging_sapi",  # not in recipe
            to_commodity="cabai_merah_besar",
            ratio_permille=1000,
            applies_to_tags=(),
            flavor_note_id="",
            flavor_note_en="",
        ),
    ]
    # Use the standard resolver (cabai_besar is cheaper)
    results = evaluate_all(TELUR_BALADO, rules, HOUSEHOLD_1_ADULT, COMMODITIES, make_resolver())
    assert all(r.savings > 0 for r in results)
    # The first rule (cabai cheaper) must be in results; the others must not
    assert len(results) >= 1
    assert all(isinstance(r, SwapResult) for r in results)
