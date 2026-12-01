"""Property-based tests for schedule.py (superapp-v1, Properties 1-6).

Validates: Requirements 10.3-10.8, 10.10, 6.6, 6.7
"""

from __future__ import annotations

import dataclasses
import datetime

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.money import EngineValidationError, div_round_half_up
from app.engine.prices import PriceResolver
from app.engine.schedule import (
    ScheduleSlotIn,
    cost_schedule,
    remaining_budget,
)
from app.engine.units import REFERENCE_SIZE, Commodity, Household, Recipe, RecipeLine

# ---------------------------------------------------------------------------
# Fixed catalogue + strategies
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
def prices_st(draw, full: bool = True) -> dict[str, int]:
    if full:
        return {c: draw(price_st) for c in CIDS}
    chosen = draw(st.lists(st.sampled_from(CIDS), unique=True, max_size=len(CIDS)))
    return {c: draw(price_st) for c in chosen}


def make_resolver(prices: dict[str, int]) -> PriceResolver:
    return PriceResolver(prices, {}, {}, "2026-01")


@st.composite
def slots_st(draw, recipe_ids: list[str], max_portions: int = 6) -> list[ScheduleSlotIn]:
    keys = draw(
        st.lists(
            st.tuples(
                st.dates(
                    min_value=datetime.date(2026, 1, 1), max_value=datetime.date(2026, 12, 31)
                ),
                st.sampled_from(MEALS),
            ),
            min_size=0,
            max_size=8,
            unique=True,
        )
    )
    return [
        ScheduleSlotIn(
            date=d.isoformat(),
            meal=m,  # type: ignore[arg-type]
            recipe_id=draw(st.sampled_from(recipe_ids)),
            portions=draw(st.integers(min_value=1, max_value=max_portions)),
        )
        for d, m in keys
    ]


@st.composite
def scenario_st(draw, full_prices: bool = True, min_slots: int = 0):
    recipes = draw(recipes_st())
    slots = draw(slots_st(sorted(recipes)))
    if len(slots) < min_slots:
        slots = [
            ScheduleSlotIn("2026-03-01", "pagi", sorted(recipes)[0], 1),
            *slots,
        ][: max(min_slots, len(slots))]
        # dedupe in case the fallback slot collides
        seen: set[tuple[str, str]] = set()
        slots = [s for s in slots if not ((s.date, s.meal) in seen or seen.add((s.date, s.meal)))]
    return recipes, slots, draw(household_st), draw(prices_st(full_prices))


def _factor(h: Household, portions: int) -> int:
    return (h.adults * 1000 + h.children * h.child_factor_permille) * portions


def _expected_slot_cost(recipe: Recipe, h: Household, prices: dict[str, int], portions: int) -> int:
    total = 0
    for rl in recipe.lines:
        if rl.commodity_id not in prices:
            continue
        ref = REFERENCE_SIZE[COMMODITIES[rl.commodity_id].base_unit]
        total += div_round_half_up(
            prices[rl.commodity_id] * rl.qty_base * _factor(h, portions), ref * 1000
        )
    return total


# ---------------------------------------------------------------------------
# Property 1
# ---------------------------------------------------------------------------


# Feature: superapp-v1, Property 1: Schedule total reconciles
@given(scenario_st())
@settings(max_examples=100)
def test_p1_schedule_total_reconciles(scenario) -> None:
    """**Validates: Requirements 10.3, 10.4**"""
    recipes, slots, household, prices = scenario
    result = cost_schedule(slots, recipes, household, COMMODITIES, make_resolver(prices))
    assert result.total == sum(s.cost for s in result.slots)
    assert len(result.slots) == len(slots)
    for sc in result.slots:
        assert sc.cost == _expected_slot_cost(recipes[sc.recipe_id], household, prices, sc.portions)


# ---------------------------------------------------------------------------
# Property 2
# ---------------------------------------------------------------------------


# Feature: superapp-v1, Property 2: Portion scaling is monotone
@given(
    recipes=recipes_st(),
    household=household_st,
    prices=prices_st(),
    p1=st.integers(min_value=1, max_value=20),
    extra=st.integers(min_value=0, max_value=20),
)
@settings(max_examples=100)
def test_p2_portion_scaling_monotone(recipes, household, prices, p1, extra) -> None:
    """**Validates: Requirement 10.5**"""
    rid = sorted(recipes)[0]
    resolver = make_resolver(prices)

    def cost_at(p: int) -> int:
        slot = ScheduleSlotIn("2026-03-01", "siang", rid, p)
        return cost_schedule([slot], recipes, household, COMMODITIES, resolver).total

    assert cost_at(p1) <= cost_at(p1 + extra)
    # Doubling bound: at most 2x plus one rupiah per line.
    assert cost_at(2 * p1) <= 2 * cost_at(p1) + len(recipes[rid].lines)


# ---------------------------------------------------------------------------
# Property 3
# ---------------------------------------------------------------------------


# Feature: superapp-v1, Property 3: Determinism and order independence
@given(scenario_st(), st.randoms(use_true_random=False))
@settings(max_examples=100)
def test_p3_determinism_and_order_independence(scenario, rnd) -> None:
    """**Validates: Requirement 10.6**"""
    recipes, slots, household, prices = scenario
    resolver = make_resolver(prices)
    first = cost_schedule(slots, recipes, household, COMMODITIES, resolver)
    second = cost_schedule(slots, recipes, household, COMMODITIES, resolver)
    assert first == second

    shuffled = list(slots)
    rnd.shuffle(shuffled)
    permuted = cost_schedule(shuffled, recipes, household, COMMODITIES, resolver)
    assert permuted.total == first.total
    assert permuted == first


# ---------------------------------------------------------------------------
# Property 4
# ---------------------------------------------------------------------------


# Feature: superapp-v1, Property 4: Missing prices are never zero
@given(scenario_st(full_prices=False, min_slots=1))
@settings(max_examples=100)
def test_p4_missing_prices_never_zero(scenario) -> None:
    """**Validates: Requirements 10.7, 9.8, 8.4**"""
    recipes, slots, household, prices = scenario
    result = cost_schedule(slots, recipes, household, COMMODITIES, make_resolver(prices))

    expected_missing: set[str] = set()
    for s in slots:
        slot_missing = {
            rl.commodity_id for rl in recipes[s.recipe_id].lines if rl.commodity_id not in prices
        }
        expected_missing |= slot_missing
    assert set(result.missing_commodity_ids) == expected_missing
    assert result.complete == (not expected_missing)
    for sc in result.slots:
        slot_missing = {
            rl.commodity_id for rl in recipes[sc.recipe_id].lines if rl.commodity_id not in prices
        }
        assert set(sc.missing_commodity_ids) == slot_missing
        assert sc.complete == (not slot_missing)
    # A zero-priced commodity is also treated as missing, never as free.
    if slots:
        rid = slots[0].recipe_id
        cid = recipes[rid].lines[0].commodity_id
        zero_prices = {**prices, cid: 0}
        zr = cost_schedule(slots, recipes, household, COMMODITIES, make_resolver(zero_prices))
        assert not zr.complete
        assert cid in zr.missing_commodity_ids


# ---------------------------------------------------------------------------
# Property 5
# ---------------------------------------------------------------------------


@st.composite
def invalid_case_st(draw):
    recipes = draw(recipes_st())
    slots = draw(slots_st(sorted(recipes)))
    base = slots or [ScheduleSlotIn("2026-03-01", "pagi", sorted(recipes)[0], 1)]
    kind = draw(st.sampled_from(["recipe", "portions", "meal", "duplicate"]))
    bad = list(base)
    i = draw(st.integers(min_value=0, max_value=len(bad) - 1))
    if kind == "recipe":
        bad[i] = dataclasses.replace(bad[i], recipe_id="unknown-recipe")
    elif kind == "portions":
        bad[i] = dataclasses.replace(bad[i], portions=draw(st.integers(max_value=0, min_value=-5)))
    elif kind == "meal":
        bad[i] = dataclasses.replace(bad[i], meal="brunch")  # type: ignore[arg-type]
    else:
        bad.append(dataclasses.replace(bad[i], portions=draw(st.integers(1, 5))))
    return recipes, bad, draw(household_st), draw(prices_st())


# Feature: superapp-v1, Property 5: Invalid input has no partial result
@given(invalid_case_st())
@settings(max_examples=100)
def test_p5_invalid_input_raises(case) -> None:
    """**Validates: Requirement 10.8**"""
    recipes, slots, household, prices = case
    with pytest.raises(EngineValidationError):
        cost_schedule(slots, recipes, household, COMMODITIES, make_resolver(prices))


# ---------------------------------------------------------------------------
# Property 6
# ---------------------------------------------------------------------------


# Feature: superapp-v1, Property 6: Remaining budget uses actual spend only
@given(
    budget=st.integers(min_value=0, max_value=10**12),
    actual=st.integers(min_value=0, max_value=10**12),
    scenario=scenario_st(),
)
@settings(max_examples=100)
def test_p6_remaining_budget_actual_only(budget, actual, scenario) -> None:
    """**Validates: Requirements 6.6, 6.7, 10.10**"""
    recipes, slots, household, prices = scenario
    before = remaining_budget(budget, actual)
    assert before == budget - actual
    # Costing a plan (an estimate) must not influence the remaining budget.
    cost_schedule(slots, recipes, household, COMMODITIES, make_resolver(prices))
    assert remaining_budget(budget, actual) == before


# ---------------------------------------------------------------------------
# Task 3.1: per-ingredient lines reconcile with the slot cost
# ---------------------------------------------------------------------------


# Feature: superapp-v1, Property 1 (extension, task 3.1): slot lines sum to the slot cost
@given(scenario_st(full_prices=False))
@settings(max_examples=100)
def test_p1_slot_lines_sum_to_slot_cost(scenario) -> None:
    """**Validates: Requirements 11.2, 11.6, 10.4**"""
    recipes, slots, household, prices = scenario
    result = cost_schedule(slots, recipes, household, COMMODITIES, make_resolver(prices))
    for sc in result.slots:
        recipe = recipes[sc.recipe_id]
        assert [ln.commodity_id for ln in sc.lines] == [rl.commodity_id for rl in recipe.lines]
        assert sc.cost == sum(ln.cost for ln in sc.lines if ln.cost is not None)
        for ln in sc.lines:
            assert (ln.cost is None) == (ln.commodity_id not in prices)
            assert (ln.price_per_ref_unit is None) == (ln.cost is None)
        assert {ln.commodity_id for ln in sc.lines if ln.cost is None} == set(
            sc.missing_commodity_ids
        )
