"""Property-based tests for schedule_needs (superapp-v1, Property 7).

Validates: Requirements 12.2, 12.3
"""

from __future__ import annotations

import datetime

from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.money import div_round_half_up
from app.engine.prices import PriceResolver
from app.engine.schedule import ScheduleSlotIn, schedule_needs
from app.engine.units import REFERENCE_SIZE, Commodity, Household, Recipe, RecipeLine

# ---------------------------------------------------------------------------
# Fixed catalogue + strategies (same shape as test_schedule_property.py)
# ---------------------------------------------------------------------------

COMMODITIES: dict[str, Commodity] = {
    f"c{i}": Commodity(id=f"c{i}", name_id=f"c{i}", name_en=f"c{i}", base_unit=u, category="test")
    for i, u in enumerate(["g", "ml", "pcs", "g", "pcs", "ml"])
}
CIDS = sorted(COMMODITIES)
MEALS = ["pagi", "siang", "malam"]

price_st = st.integers(min_value=1, max_value=500_000)
qty_st = st.integers(min_value=0, max_value=5_000)


@st.composite
def recipes_st(draw) -> dict[str, Recipe]:
    n = draw(st.integers(min_value=1, max_value=4))
    out: dict[str, Recipe] = {}
    for i in range(n):
        cids = draw(st.lists(st.sampled_from(CIDS), min_size=1, max_size=5, unique=True))
        lines = tuple(RecipeLine(c, draw(qty_st)) for c in cids)
        out[f"r{i}"] = Recipe(id=f"r{i}", name_id=f"r{i}", name_en=f"r{i}", lines=lines)
    return out


household_st = st.builds(
    lambda a, c, f: Household(id="h", adults=a, children=c, child_factor_permille=f),
    st.integers(min_value=1, max_value=4),
    st.integers(min_value=0, max_value=4),
    st.integers(min_value=0, max_value=1000),
)


@st.composite
def prices_st(draw) -> dict[str, int]:
    chosen = draw(st.lists(st.sampled_from(CIDS), unique=True, max_size=len(CIDS)))
    return {c: draw(price_st) for c in chosen}


@st.composite
def slots_st(draw, recipe_ids: list[str]) -> list[ScheduleSlotIn]:
    keys = draw(
        st.lists(
            st.tuples(
                st.dates(min_value=datetime.date(2026, 1, 1), max_value=datetime.date(2026, 3, 31)),
                st.sampled_from(MEALS),
            ),
            min_size=1,
            max_size=10,
            unique=True,
        )
    )
    return [
        ScheduleSlotIn(
            date=d.isoformat(),
            meal=m,  # type: ignore[arg-type]
            recipe_id=draw(st.sampled_from(recipe_ids)),
            portions=draw(st.integers(min_value=1, max_value=6)),
        )
        for d, m in keys
    ]


@st.composite
def scenario_st(draw):
    recipes = draw(recipes_st())
    slots = draw(slots_st(sorted(recipes)))
    return recipes, slots, draw(household_st), draw(prices_st())


def _expected_quantities(slots, recipes) -> dict[tuple[str, str], int]:
    exp: dict[tuple[str, str], int] = {}
    for s in slots:
        for rl in recipes[s.recipe_id].lines:
            key = (rl.commodity_id, COMMODITIES[rl.commodity_id].base_unit)
            exp[key] = exp.get(key, 0) + rl.qty_base * s.portions
    return exp


# Feature: superapp-v1, Property 7: Needs_List aggregation
@given(scenario_st())
@settings(max_examples=100)
def test_p7_needs_list_aggregation(scenario) -> None:
    """**Validates: Requirements 12.2, 12.3**"""
    recipes, slots, household, prices = scenario
    resolver = PriceResolver(prices, {}, {}, "2026-01")
    result = schedule_needs(slots, recipes, household, COMMODITIES, resolver)
    merged = result.merged

    expected = _expected_quantities(slots, recipes)
    factor = household.adults * 1000 + household.children * household.child_factor_permille

    # Never merged across units: one line per (commodity, unit), unit is the base unit.
    keys = [(ln.commodity_id, ln.unit) for ln in merged.lines]
    assert len(keys) == len(set(keys))
    assert set(keys) == set(expected)

    # Merged quantity == sum of per-slot base quantities; per unit as well.
    by_unit_lines: dict[str, int] = {}
    by_unit_expected: dict[str, int] = {}
    for ln in merged.lines:
        assert ln.total_qty_base == expected[(ln.commodity_id, ln.unit)]
        by_unit_lines[ln.unit] = by_unit_lines.get(ln.unit, 0) + ln.total_qty_base
    for (_, unit), qty in expected.items():
        by_unit_expected[unit] = by_unit_expected.get(unit, 0) + qty
    assert by_unit_lines == by_unit_expected

    # One rounding per line; total is the sum of the priced lines.
    for ln in merged.lines:
        family = div_round_half_up(ln.total_qty_base * factor, 1000)
        assert ln.qty_family_base == family
        if ln.commodity_id in prices:
            assert ln.cost == div_round_half_up(
                prices[ln.commodity_id] * family, REFERENCE_SIZE[ln.unit]
            )
        else:
            assert ln.cost is None
    assert merged.total == sum(ln.cost for ln in merged.lines if ln.cost is not None)
    missing = {ln.commodity_id for ln in merged.lines if ln.cost is None}
    assert set(merged.missing_commodity_ids) == missing
    assert merged.complete == (not missing)

    # Weekly lists: quantities add up to the merged quantities, totals equal line sums.
    week_qty: dict[tuple[str, str], int] = {}
    for wk in result.weeks:
        assert wk.needs.total == sum(ln.cost for ln in wk.needs.lines if ln.cost is not None)
        for ln in wk.needs.lines:
            key = (ln.commodity_id, ln.unit)
            week_qty[key] = week_qty.get(key, 0) + ln.total_qty_base
    assert week_qty == expected
