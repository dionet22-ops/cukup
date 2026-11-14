"""Unit tests for costing.py — hand-checked telur_balado fixture.

Prices from data/prices/nasional/2026-11.json (hardcoded, no file I/O):
    telur_ayam_ras:          28900
    cabai_merah_keriting:    99200
    bawang_merah:            43500
    bawang_putih:            40100
    minyak_goreng_kemasan_1: 24900

Recipe lines from data/seed/recipes.json (hardcoded):
    telur_ayam_ras:          60 g
    cabai_merah_keriting:    20 g
    bawang_merah:            15 g
    bawang_putih:             8 g
    minyak_goreng_kemasan_1: 10 g

Hand-computed costs (1 adult, portion_factor_permille=1000):
    telur_ayam_ras:          div_round_half_up(28900*60*1000, 1000*1000) = 1734
    cabai_merah_keriting:    div_round_half_up(99200*20*1000, 1000*1000) = 1984
    bawang_merah:            div_round_half_up(43500*15*1000, 1000*1000) =  653
    bawang_putih:            div_round_half_up(40100* 8*1000, 1000*1000) =  321
    minyak_goreng_kemasan_1: div_round_half_up(24900*10*1000, 1000*1000) =  249
    total: 4941

Sari household (2 adults + 2 children, child_factor=500 → portion_factor=3000):
    portion_factor applied INSIDE div_round_half_up before rounding (spec-correct):
    telur_ayam_ras:          div_round_half_up(28900*60*3000, 1_000_000) = 5202
    cabai_merah_keriting:    div_round_half_up(99200*20*3000, 1_000_000) = 5952
    bawang_merah:            div_round_half_up(43500*15*3000, 1_000_000) = 1958  (not 653×3=1959)
    bawang_putih:            div_round_half_up(40100* 8*3000, 1_000_000) =  962  (not 321×3=963)
    minyak_goreng_kemasan_1: div_round_half_up(24900*10*3000, 1_000_000) =  747
    total: 14821
    Note: differs from (1-adult total × 3 = 14823) by Rp2 because bawang_merah and
    bawang_putih have half-integer numerators at factor=1000 that round up once at
    factor=3000 rather than rounding up each time at factor=1000.
"""

import pytest

from app.engine.costing import LineCost, RecipeCost, line_cost, recipe_cost
from app.engine.money import EngineValidationError
from app.engine.prices import MissingPriceError, PriceResolver, ResolvedPrice
from app.engine.units import Commodity, Household, Recipe, RecipeLine

# ---------------------------------------------------------------------------
# Shared fixtures — built from domain dataclasses, no file I/O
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

HOUSEHOLD_SARI = Household(
    id="sari",
    adults=2,
    children=2,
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


def resolved(commodity_id: str, price: int) -> ResolvedPrice:
    return ResolvedPrice(
        commodity_id=commodity_id,
        price_per_ref_unit=price,
        source_tag="snapshot",
        is_stale=False,
    )


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------


def test_telur_balado_1_adult_line_costs() -> None:
    """Each line cost matches the hand-computed value for 1 adult (portion_factor=1000)."""
    result = recipe_cost(TELUR_BALADO, HOUSEHOLD_1_ADULT, COMMODITIES, make_resolver())

    costs_by_id = {lc.commodity_id: lc.cost for lc in result.lines}

    assert costs_by_id["telur_ayam_ras"] == 1734
    assert costs_by_id["cabai_merah_keriting"] == 1984
    assert costs_by_id["bawang_merah"] == 653
    assert costs_by_id["bawang_putih"] == 321
    assert costs_by_id["minyak_goreng_kemasan_1"] == 249


def test_telur_balado_1_adult_total() -> None:
    """Total cost for 1 adult is 4941 Rp."""
    result = recipe_cost(TELUR_BALADO, HOUSEHOLD_1_ADULT, COMMODITIES, make_resolver())
    assert result.total == 4941


def test_telur_balado_sari_household() -> None:
    """Sari household (2 adults + 2 children, child_factor=500) → total 14821 Rp.

    portion_factor_permille = 2*1000 + 2*500 = 3000, applied inside each line before
    rounding. Differs from naive (1-adult cost × 3 = 14823) by Rp2: bawang_merah and
    bawang_putih have half-integer numerators at factor=1000 that each round up once,
    but at factor=3000 those numerators are exact integers so no extra rounding occurs.
    """
    result = recipe_cost(TELUR_BALADO, HOUSEHOLD_SARI, COMMODITIES, make_resolver())
    assert result.portion_factor_permille == 3000
    assert result.total == 14821


def test_recipe_cost_total_equals_sum_of_lines() -> None:
    """result.total == sum(l.cost for l in result.lines) exactly (reconciliation)."""
    result = recipe_cost(TELUR_BALADO, HOUSEHOLD_SARI, COMMODITIES, make_resolver())
    assert result.total == sum(lc.cost for lc in result.lines)


def test_missing_price_raises() -> None:
    """A recipe line whose commodity has no price raises MissingPriceError."""
    recipe_with_unknown_price = Recipe(
        id="test_recipe",
        name_id="Test",
        name_en="Test",
        lines=(RecipeLine(commodity_id="telur_ayam_ras", qty_base=60),),
    )
    commodities = {
        "telur_ayam_ras": COMMODITIES["telur_ayam_ras"],
    }
    # Resolver with empty snapshot — no price available
    resolver = PriceResolver(
        snapshot_prices={},
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )
    with pytest.raises(MissingPriceError) as exc_info:
        recipe_cost(recipe_with_unknown_price, HOUSEHOLD_1_ADULT, commodities, resolver)
    assert exc_info.value.commodity_id == "telur_ayam_ras"


def test_missing_commodity_raises() -> None:
    """A recipe line whose commodity_id is not in the commodities dict raises EngineValidationError."""
    recipe_with_unknown_commodity = Recipe(
        id="test_recipe",
        name_id="Test",
        name_en="Test",
        lines=(RecipeLine(commodity_id="unknown_ingredient", qty_base=100),),
    )
    with pytest.raises(EngineValidationError, match="unknown_ingredient"):
        recipe_cost(
            recipe_with_unknown_commodity,
            HOUSEHOLD_1_ADULT,
            COMMODITIES,
            make_resolver(),
        )
