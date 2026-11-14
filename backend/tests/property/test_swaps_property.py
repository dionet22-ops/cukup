"""Property-based tests for swaps.py.

P5: Swap savings == before − after; surfaced swaps have savings > 0.

All tests use @settings(max_examples=100).

Validates: Requirements 8 (swap evaluation invariants P5)
"""

from __future__ import annotations

from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.prices import PriceResolver
from app.engine.swaps import evaluate
from app.engine.units import Commodity, Household, Recipe, RecipeLine, SwapRule

# ---------------------------------------------------------------------------
# Shared strategies
# ---------------------------------------------------------------------------

# Valid base units compatible with PIHPS ingredients
base_unit_st = st.sampled_from(["g", "ml", "pcs"])

# Positive prices: 1..999_999 to avoid overflow in numerator
price_st = st.integers(min_value=1, max_value=999_999)

# Positive quantities: 1..10_000 base units
qty_st = st.integers(min_value=1, max_value=10_000)

# Positive ratio permille: 1..2000 (allowing substitution at double quantity)
ratio_st = st.integers(min_value=1, max_value=2000)


def make_commodity(commodity_id: str, base_unit: str) -> Commodity:
    return Commodity(
        id=commodity_id,
        name_id=commodity_id,
        name_en=commodity_id,
        base_unit=base_unit,  # type: ignore[arg-type]
        category="test",
    )


# ---------------------------------------------------------------------------
# P5a: savings == cost_before - cost_after
# ---------------------------------------------------------------------------


@given(
    base_unit=base_unit_st,
    qty_from=qty_st,
    price_from=price_st,
    price_to=price_st,
    ratio_permille=ratio_st,
    adults=st.integers(min_value=1, max_value=5),
    children=st.integers(min_value=0, max_value=4),
)
@settings(max_examples=100)
def test_p5_savings_equals_before_minus_after(
    base_unit: str,
    qty_from: int,
    price_from: int,
    price_to: int,
    ratio_permille: int,
    adults: int,
    children: int,
) -> None:
    """P5: If evaluate returns a SwapResult, savings == cost_before - cost_after exactly.

    Validates: Requirements 8
    """
    from_id = "ingredient_from"
    to_id = "ingredient_to"

    commodities = {
        from_id: make_commodity(from_id, base_unit),
        to_id: make_commodity(to_id, base_unit),
    }

    recipe = Recipe(
        id="test_recipe",
        name_id="Test",
        name_en="Test",
        lines=(RecipeLine(commodity_id=from_id, qty_base=qty_from),),
    )

    rule = SwapRule(
        id="test_rule",
        from_commodity=from_id,
        to_commodity=to_id,
        ratio_permille=ratio_permille,
        applies_to_tags=(),
        flavor_note_id="",
        flavor_note_en="",
    )

    household = Household(
        id="test_household",
        adults=adults,
        children=children,
        child_factor_permille=500,
    )

    resolver = PriceResolver(
        snapshot_prices={from_id: price_from, to_id: price_to},
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )

    result = evaluate(recipe, rule, household, commodities, resolver)

    # If a result is returned, the invariant must hold exactly
    if result is not None:
        assert result.savings == result.cost_before - result.cost_after


# ---------------------------------------------------------------------------
# P5b: surfaced swaps always have savings > 0
# ---------------------------------------------------------------------------


@given(
    base_unit=base_unit_st,
    qty_from=qty_st,
    price_from=price_st,
    price_to=price_st,
    ratio_permille=ratio_st,
    adults=st.integers(min_value=1, max_value=5),
    children=st.integers(min_value=0, max_value=4),
)
@settings(max_examples=100)
def test_p5_surfaced_swaps_have_positive_savings(
    base_unit: str,
    qty_from: int,
    price_from: int,
    price_to: int,
    ratio_permille: int,
    adults: int,
    children: int,
) -> None:
    """P5: Every SwapResult returned by evaluate has savings > 0.

    Validates: Requirements 8
    """
    from_id = "ingredient_from"
    to_id = "ingredient_to"

    commodities = {
        from_id: make_commodity(from_id, base_unit),
        to_id: make_commodity(to_id, base_unit),
    }

    recipe = Recipe(
        id="test_recipe",
        name_id="Test",
        name_en="Test",
        lines=(RecipeLine(commodity_id=from_id, qty_base=qty_from),),
    )

    rule = SwapRule(
        id="test_rule",
        from_commodity=from_id,
        to_commodity=to_id,
        ratio_permille=ratio_permille,
        applies_to_tags=(),
        flavor_note_id="",
        flavor_note_en="",
    )

    household = Household(
        id="test_household",
        adults=adults,
        children=children,
        child_factor_permille=500,
    )

    resolver = PriceResolver(
        snapshot_prices={from_id: price_from, to_id: price_to},
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )

    result = evaluate(recipe, rule, household, commodities, resolver)

    if result is not None:
        assert result.savings > 0
