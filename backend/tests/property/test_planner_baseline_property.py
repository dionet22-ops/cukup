"""Property tests for the planner's baseline_total and change details (dapur-app task 3).

P15: total == baseline_total - sum(change.savings); a baseline within budget yields no
changes and total == baseline_total; every change carries its structured detail fields.

Validates: dapur-app Requirements 14.1
"""

from __future__ import annotations

from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.planner import PlanRequest, StapleSetting, plan
from app.engine.prices import PriceResolver
from app.engine.units import Commodity, Household, Recipe, RecipeLine, SwapRule

IDS = ("ca", "cb", "cc", "rice")


@st.composite
def _request(draw: st.DrawFn) -> PlanRequest:
    prices = {cid: draw(st.integers(1, 99_999)) for cid in IDS}
    qty_a = draw(st.integers(1, 500))
    qty_b = draw(st.integers(1, 500))
    recipes = (
        Recipe("ra", "A", "A", tags=("t",), protein_tag="animal", lines=(RecipeLine("ca", qty_a),)),
        Recipe("rb", "B", "B", tags=("t",), protein_tag="animal", lines=(RecipeLine("cb", qty_b),)),
    )
    rules = (SwapRule("s1", "ca", "cc", 1000),)
    staples = (StapleSetting("rice", draw(st.integers(0, 300))),) if draw(st.booleans()) else ()
    return PlanRequest(
        household=Household(
            id="h", adults=draw(st.integers(1, 3)), children=draw(st.integers(0, 3))
        ),
        favorites=recipes,
        swap_rules=rules,
        commodities={c: Commodity(c, c, c, "g", "t") for c in IDS},
        resolver=PriceResolver(prices, {}, {}, "2026-11"),
        budget=draw(st.integers(1, 3_000_000)),
        days=draw(st.integers(1, 14)),
        slots_per_day=draw(st.integers(1, 2)),
        max_per_week=draw(st.integers(1, 14)),
        staples=staples,
    )


@given(_request())
@settings(max_examples=100, deadline=None)
def test_p15_baseline_total_invariant(request: PlanRequest) -> None:
    result = plan(request)
    assert result.total == result.baseline_total - sum(c.savings for c in result.changes)
    if result.baseline_total <= request.budget:
        assert result.changes == ()
        assert result.total == result.baseline_total
    assert result.feasible == (result.total <= request.budget)
    for change in result.changes:
        assert change.recipe_id is not None
        if change.kind == "swap":
            assert (change.from_commodity, change.to_commodity, change.rule_id) == (
                "ca",
                "cc",
                "s1",
            )
            assert change.slot_index is None
        else:
            assert change.slot_index is not None
            assert change.replacement_recipe_id is not None
            assert change.replacement_recipe_id != change.recipe_id
