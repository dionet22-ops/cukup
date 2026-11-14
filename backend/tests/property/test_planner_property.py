"""Property-based tests for planner.py.

P6: Feasible plan ⟹ total ≤ budget, all slots filled.
P7: Baseline ≤ budget ⟹ zero changes.
P8: Higher budget ⟹ changes are a prefix of the lower-budget change list.

All tests use @settings(max_examples=50) — planner is expensive; this keeps
the total suite within 3 minutes on a Windows dev machine.

Validates: Requirements 7 (planner invariants P6, P7, P8)
"""

from __future__ import annotations

from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.planner import PlanRequest, plan
from app.engine.prices import PriceResolver
from app.engine.units import Commodity, Household, Recipe, RecipeLine

# ---------------------------------------------------------------------------
# Strategy helpers
# ---------------------------------------------------------------------------

# Prices and quantities: small positive integers (avoid overflow in cost maths)
price_st = st.integers(min_value=1, max_value=99_999)
qty_st = st.integers(min_value=1, max_value=500)
budget_st = st.integers(min_value=1, max_value=10_000_000)


def _make_commodity(cid: str) -> Commodity:
    return Commodity(id=cid, name_id=cid, name_en=cid, base_unit="g", category="test")


def _make_line(cid: str, qty: int) -> RecipeLine:
    return RecipeLine(commodity_id=cid, qty_base=qty)


@st.composite
def plan_request_st(draw: st.DrawFn, budget: int | None = None) -> PlanRequest:
    """Generate a small, self-consistent PlanRequest.

    * 2 recipes, each with 1 ingredient.
    * Commodity ids guaranteed to have prices in the resolver.
    * days ∈ [1, 7], slots_per_day ∈ [1, 2], max_per_week ∈ [1, 14].
    * No swap rules, no staples (keeps the test focused on the structural properties).
    """
    days = draw(st.integers(min_value=1, max_value=7))
    slots_per_day = draw(st.integers(min_value=1, max_value=2))
    max_per_week = draw(st.integers(min_value=1, max_value=14))

    # Recipe A: commodity "ca" with price_a
    price_a = draw(price_st)
    qty_a = draw(qty_st)
    # Recipe B: commodity "cb" with price_b
    price_b = draw(price_st)
    qty_b = draw(qty_st)

    recipe_a = Recipe(
        id="ra",
        name_id="Resep A",
        name_en="Recipe A",
        protein_tag="animal",
        lines=(RecipeLine(commodity_id="ca", qty_base=qty_a),),
    )
    recipe_b = Recipe(
        id="rb",
        name_id="Resep B",
        name_en="Recipe B",
        protein_tag="animal",
        lines=(RecipeLine(commodity_id="cb", qty_base=qty_b),),
    )

    commodities = {
        "ca": _make_commodity("ca"),
        "cb": _make_commodity("cb"),
    }
    resolver = PriceResolver(
        snapshot_prices={"ca": price_a, "cb": price_b},
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )
    household = Household(
        id="h1",
        adults=1,
        children=0,
        child_factor_permille=500,
        province="test",
    )

    effective_budget = budget if budget is not None else draw(budget_st)

    return PlanRequest(
        household=household,
        favorites=(recipe_a, recipe_b),
        swap_rules=(),
        commodities=commodities,
        resolver=resolver,
        budget=effective_budget,
        days=days,
        slots_per_day=slots_per_day,
        max_per_week=max_per_week,
        staples=(),
    )


# ---------------------------------------------------------------------------
# P6: Feasible plan ⟹ total ≤ budget AND all slots filled
# ---------------------------------------------------------------------------


@given(request=plan_request_st())
@settings(max_examples=50)
def test_p6_feasible_plan_within_budget(request: PlanRequest) -> None:
    """P6: If result.feasible → result.total ≤ request.budget.
    Always: len(result.slots) == request.days * request.slots_per_day.

    Validates: Requirements 7
    """
    result = plan(request)

    # Always: all slots are filled
    assert len(result.slots) == request.days * request.slots_per_day

    # Conditional: feasibility implies cost within budget
    if result.feasible:
        assert result.total <= request.budget

    # Consistency: infeasible means shortfall > 0 and shortfall == total - budget
    if not result.feasible:
        assert result.shortfall > 0
        assert result.shortfall == result.total - request.budget


# ---------------------------------------------------------------------------
# P7: Baseline ≤ budget ⟹ zero changes
# ---------------------------------------------------------------------------


@given(
    # Draw a request then override budget to be very high
    base=plan_request_st(),
)
@settings(max_examples=50)
def test_p7_baseline_within_budget_zero_changes(base: PlanRequest) -> None:
    """P7: When budget > any possible plan cost, result.changes is empty.

    We set budget = 10_000_000_000 (ten billion Rp) which cannot be exceeded
    by a small plan (max 7 days × 2 slots × 99_999 price × 500 qty / 1 ref =
    7 × 2 × 99_999 × 500 × 1000 / 1_000_000 ≈ 700_000 Rp).

    Validates: Requirements 7
    """
    import dataclasses

    # Maximum possible cost with our strategy bounds:
    # price_st ≤ 99_999, qty_st ≤ 500, portion_factor = 1000, REFERENCE_SIZE["g"] = 1000
    # max_line_cost = div_round_half_up(99_999 * 500 * 1000, 1_000_000) = 49_999 (rounded)
    # max_slot_cost = 49_999 (1 line per recipe)
    # max_slots = 7 * 2 = 14
    # max_total = 14 * 49_999 = 699_986 Rp
    high_budget = 1_000_000_000  # 1 billion — well above any strategy-generated plan

    request = dataclasses.replace(base, budget=high_budget)
    result = plan(request)

    assert result.feasible is True
    assert len(result.changes) == 0
    assert result.total <= high_budget


# ---------------------------------------------------------------------------
# P8: Higher budget ⟹ changes are a prefix of the lower-budget change list
# ---------------------------------------------------------------------------


@given(
    base=plan_request_st(budget=1),  # budget=1 always forces changes
    delta=st.integers(min_value=0, max_value=500_000),
)
@settings(max_examples=50)
def test_p8_higher_budget_prefix(base: PlanRequest, delta: int) -> None:
    """P8: result_high.changes is a prefix of result_low.changes.

    Because action order is fixed and only the stopping point varies with
    budget, increasing the budget can only shorten the applied change list
    from the front (prefix property).

    budget_low  = 1   → forces maximum changes
    budget_high = 1 + delta

    Validates: Requirements 7
    """
    import dataclasses

    budget_low = 1
    budget_high = budget_low + delta

    result_low = plan(dataclasses.replace(base, budget=budget_low))
    result_high = plan(dataclasses.replace(base, budget=budget_high))

    n_high = len(result_high.changes)
    n_low = len(result_low.changes)

    # The high-budget plan must apply fewer or equal changes
    assert n_high <= n_low, (
        f"Higher budget produced MORE changes ({n_high}) than lower budget ({n_low})"
    )

    # The high-budget changes must be a prefix of the low-budget changes
    for i, change in enumerate(result_high.changes):
        assert change.action_id == result_low.changes[i].action_id, (
            f"Prefix mismatch at position {i}: "
            f"high={change.action_id!r} vs low={result_low.changes[i].action_id!r}"
        )
