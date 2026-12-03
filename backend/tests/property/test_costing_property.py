"""Property-based tests for costing.py.

P2: recipe_cost total == sum of line costs (reconciliation).
P3: line_cost is monotone non-decreasing in qty_base, price_per_ref_unit,
    and portion_factor_permille.

All tests use @settings(max_examples=100) to keep total suite under 2 minutes
on Windows.

Validates: Requirements 6 (costing invariants P2, P3)
"""

from __future__ import annotations

from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.costing import line_cost, recipe_cost
from app.engine.prices import PriceResolver, ResolvedPrice
from app.engine.units import Commodity, Household, Recipe, RecipeLine

# ---------------------------------------------------------------------------
# Shared strategies
# ---------------------------------------------------------------------------

# Positive integers for prices and quantities (1..999_999 to avoid overflow)
positive_int = st.integers(min_value=1, max_value=999_999)

# Valid base units
base_unit_st = st.sampled_from(["g", "ml", "pcs"])


# A minimal Commodity with a given base_unit
def make_commodity(base_unit: str) -> Commodity:
    return Commodity(
        id="test_commodity",
        name_id="Bahan Uji",
        name_en="Test Ingredient",
        base_unit=base_unit,  # type: ignore[arg-type]
        category="test",
    )


def make_recipe_line(commodity_id: str, qty_base: int) -> RecipeLine:
    return RecipeLine(commodity_id=commodity_id, qty_base=qty_base)


def make_resolved_price(commodity_id: str, price: int) -> ResolvedPrice:
    return ResolvedPrice(
        commodity_id=commodity_id,
        price_per_ref_unit=price,
        source_tag="snapshot",
        is_stale=False,
    )


# ---------------------------------------------------------------------------
# P2: recipe_cost total == sum of line costs
# ---------------------------------------------------------------------------


@given(
    # 1–5 lines, each with its own commodity id, qty, and price
    line_data=st.lists(
        st.tuples(
            st.text(alphabet=st.characters(whitelist_categories=("Ll",)), min_size=3, max_size=12),
            st.integers(min_value=1, max_value=10_000),  # qty_base
            st.integers(min_value=1, max_value=999_999),  # price_per_ref_unit
            base_unit_st,
        ),
        min_size=1,
        max_size=5,
    ),
    portion_factor_permille=st.integers(min_value=1, max_value=10_000),
)
@settings(max_examples=100)
def test_p2_recipe_cost_equals_sum_of_line_costs(
    line_data: list[tuple[str, int, int, str]],
    portion_factor_permille: int,
) -> None:
    """P2: RecipeCost.total == sum(l.cost for l in lines) exactly.

    Validates: Requirements 6
    """
    # Deduplicate commodity ids to avoid collisions
    seen: dict[str, tuple[int, int, str]] = {}
    for cid, qty, price, unit in line_data:
        if cid not in seen:
            seen[cid] = (qty, price, unit)

    commodities: dict[str, Commodity] = {}
    snapshot_prices: dict[str, int] = {}
    recipe_lines: list[RecipeLine] = []

    for cid, (qty, price, unit) in seen.items():
        commodities[cid] = Commodity(
            id=cid,
            name_id=cid,
            name_en=cid,
            base_unit=unit,
            category="test",  # type: ignore[arg-type]
        )
        snapshot_prices[cid] = price
        recipe_lines.append(RecipeLine(commodity_id=cid, qty_base=qty))

    recipe = Recipe(
        id="test",
        name_id="Test",
        name_en="Test",
        lines=tuple(recipe_lines),
    )

    # Build a household whose portion_factor equals the generated value
    # adults*1000 + children*500 = portion_factor_permille
    # Simplest: use adults only (children=0), so adults = portion_factor // 1000,
    # but portion_factor may not be a multiple of 1000, so use a fake household
    # and test the invariant directly on the returned RecipeCost.
    adults = max(1, portion_factor_permille // 1000)
    household = Household(
        id="test",
        adults=adults,
        children=0,
        child_factor_permille=500,
    )

    resolver = PriceResolver(
        snapshot_prices=snapshot_prices,
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )

    result = recipe_cost(recipe, household, commodities, resolver)

    # P2: total must exactly equal sum of line costs
    assert result.total == sum(lc.cost for lc in result.lines)


# ---------------------------------------------------------------------------
# P3: line_cost is monotone non-decreasing
# ---------------------------------------------------------------------------


@given(
    base_unit=base_unit_st,
    qty1=st.integers(min_value=0, max_value=50_000),
    delta_qty=st.integers(min_value=0, max_value=50_000),
    price=st.integers(min_value=1, max_value=999_999),
    portion_factor=st.integers(min_value=1, max_value=10_000),
)
@settings(max_examples=100)
def test_p3_line_cost_monotone_in_qty_base(
    base_unit: str,
    qty1: int,
    delta_qty: int,
    price: int,
    portion_factor: int,
) -> None:
    """P3: qty1 <= qty2 ⟹ line_cost(...qty1...) <= line_cost(...qty2...).

    Validates: Requirements 6
    """
    qty2 = qty1 + delta_qty
    commodity = make_commodity(base_unit)

    lc1 = line_cost(
        make_recipe_line("c", qty1),
        commodity,
        make_resolved_price("c", price),
        portion_factor,
    )
    lc2 = line_cost(
        make_recipe_line("c", qty2),
        commodity,
        make_resolved_price("c", price),
        portion_factor,
    )

    assert lc1.cost <= lc2.cost


@given(
    base_unit=base_unit_st,
    qty=st.integers(min_value=1, max_value=50_000),
    price1=st.integers(min_value=1, max_value=499_999),
    delta_price=st.integers(min_value=0, max_value=499_999),
    portion_factor=st.integers(min_value=1, max_value=10_000),
)
@settings(max_examples=100)
def test_p3_line_cost_monotone_in_price(
    base_unit: str,
    qty: int,
    price1: int,
    delta_price: int,
    portion_factor: int,
) -> None:
    """P3: price1 <= price2 ⟹ line_cost(...price1...) <= line_cost(...price2...).

    Validates: Requirements 6
    """
    price2 = price1 + delta_price
    commodity = make_commodity(base_unit)

    lc1 = line_cost(
        make_recipe_line("c", qty),
        commodity,
        make_resolved_price("c", price1),
        portion_factor,
    )
    lc2 = line_cost(
        make_recipe_line("c", qty),
        commodity,
        make_resolved_price("c", price2),
        portion_factor,
    )

    assert lc1.cost <= lc2.cost


@given(
    base_unit=base_unit_st,
    qty=st.integers(min_value=1, max_value=50_000),
    price=st.integers(min_value=1, max_value=999_999),
    pf1=st.integers(min_value=1, max_value=5_000),
    delta_pf=st.integers(min_value=0, max_value=5_000),
)
@settings(max_examples=100)
def test_p3_line_cost_monotone_in_portion_factor(
    base_unit: str,
    qty: int,
    price: int,
    pf1: int,
    delta_pf: int,
) -> None:
    """P3: pf1 <= pf2 ⟹ line_cost(...pf1...) <= line_cost(...pf2...).

    Validates: Requirements 6
    """
    pf2 = pf1 + delta_pf
    commodity = make_commodity(base_unit)
    rl = make_recipe_line("c", qty)
    rp = make_resolved_price("c", price)

    lc1 = line_cost(rl, commodity, rp, pf1)
    lc2 = line_cost(rl, commodity, rp, pf2)

    assert lc1.cost <= lc2.cost
