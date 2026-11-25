"""Property-based tests for shopping.py.

P12: Shopping list total == Σ line costs (reconciliation).

Validates: Requirements 11
"""

from __future__ import annotations

from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.prices import PriceResolver
from app.engine.shopping import shopping_list
from app.engine.planner import SlotAssignment, StapleSetting
from app.engine.units import Commodity, Household, Recipe, RecipeLine

# ---------------------------------------------------------------------------
# Shared strategies
# ---------------------------------------------------------------------------

# Valid base units
base_unit_st = st.sampled_from(["g", "ml", "pcs"])

# Commodity id: short lowercase letters, no duplicates handled via deduplication
commodity_id_st = st.text(
    alphabet=st.characters(whitelist_categories=("Ll",)),
    min_size=3,
    max_size=12,
)

# Positive prices (1 to 999_999 to avoid integer overflow)
price_st = st.integers(min_value=1, max_value=999_999)

# Positive quantities (1 to 10_000 base units)
qty_st = st.integers(min_value=1, max_value=10_000)


# ---------------------------------------------------------------------------
# P12: shopping_list total == sum of line costs
# ---------------------------------------------------------------------------


@given(
    # 1–5 commodities: (commodity_id, qty_base_per_slot, price_per_ref_unit, base_unit)
    commodity_data=st.lists(
        st.tuples(commodity_id_st, qty_st, price_st, base_unit_st),
        min_size=1,
        max_size=5,
    ),
    # 1–7 slots (all use the same recipe)
    num_slots=st.integers(min_value=1, max_value=7),
    # 1–3 adults, 0–4 children
    adults=st.integers(min_value=1, max_value=3),
    children=st.integers(min_value=0, max_value=4),
)
@settings(max_examples=100)
def test_p12_total_equals_sum_of_lines(
    commodity_data: list[tuple[str, int, int, str]],
    num_slots: int,
    adults: int,
    children: int,
) -> None:
    """P12: ShoppingList.total == sum(l.cost for l in lines) exactly.

    Validates: Requirements 11
    """
    # Deduplicate by commodity_id — keep first occurrence
    seen: dict[str, tuple[int, int, str]] = {}
    for cid, qty, price, unit in commodity_data:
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
            base_unit=unit,  # type: ignore[arg-type]
            category="test",
        )
        snapshot_prices[cid] = price
        recipe_lines.append(RecipeLine(commodity_id=cid, qty_base=qty))

    recipe = Recipe(
        id="synthetic",
        name_id="Resep Uji",
        name_en="Synthetic Recipe",
        lines=tuple(recipe_lines),
    )

    week_slots = [
        SlotAssignment(slot_index=i, day=i, recipe_id="synthetic", cost=0)
        for i in range(num_slots)
    ]

    household = Household(
        id="test_hh",
        adults=adults,
        children=children,
        child_factor_permille=500,
    )

    resolver = PriceResolver(
        snapshot_prices=snapshot_prices,
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )

    result = shopping_list(
        week_slots=week_slots,
        recipes={"synthetic": recipe},
        staples=(),
        days_in_week=num_slots,
        household=household,
        commodities=commodities,
        resolver=resolver,
    )

    # P12: total must exactly equal sum of line costs
    assert result.total == sum(sl.cost for sl in result.lines)
    # Aggregation: each line's quantity is slots * per-slot qty (sum before costing).
    for sl in result.lines:
        assert sl.total_qty_base == seen[sl.commodity_id][0] * num_slots
