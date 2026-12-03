"""Property tests for serialize.py.

P9: identical input => byte-identical JSON. Inputs are rebuilt from scratch (and dict
insertion order is reversed on the second run) to catch hidden ordering dependence.

Validates: Requirements 9.1
"""

from __future__ import annotations

from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.budget import budget_impact
from app.engine.planner import PlanRequest, StapleSetting, plan
from app.engine.prices import PriceResolver
from app.engine.serialize import canonical_bytes
from app.engine.shopping import shopping_list
from app.engine.units import Commodity, Household, Recipe, RecipeLine, SwapRule

IDS = ["ayam", "ayam_murah", "bawang", "beras", "cabai", "tempe"]


def _build(prices: dict[str, int], budget: int, adults: int, children: int, reverse: bool):
    order = list(reversed(IDS)) if reverse else list(IDS)
    commodities = {
        c: Commodity(id=c, name_id=c, name_en=c, base_unit="g", category="t") for c in order
    }
    snapshot = {c: prices[c] for c in order}
    recipes = (
        Recipe(
            "r1",
            "r1",
            "r1",
            tags=("chicken",),
            protein_tag="animal",
            lines=(RecipeLine("ayam", 150), RecipeLine("bawang", 20)),
        ),
        Recipe(
            "r2",
            "r2",
            "r2",
            tags=("veg",),
            protein_tag="none",
            lines=(RecipeLine("cabai", 30), RecipeLine("bawang", 10)),
        ),
        Recipe(
            "r3",
            "r3",
            "r3",
            tags=("tempeh",),
            protein_tag="plant",
            lines=(RecipeLine("tempe", 100), RecipeLine("cabai", 10)),
        ),
    )
    if reverse:
        recipes = tuple(reversed(recipes))
    rules = (SwapRule("s1", "ayam", "ayam_murah", 1000, ("chicken",)),)
    household = Household(id="h", adults=adults, children=children)
    resolver = PriceResolver(snapshot, {}, {}, "2026-11")
    staples = (StapleSetting("beras", 150),)
    request = PlanRequest(
        household=household,
        favorites=recipes,
        swap_rules=rules,
        commodities=commodities,
        resolver=resolver,
        budget=budget,
        days=14,
        slots_per_day=2,
        max_per_week=4,
        staples=staples,
    )
    month = plan(request)
    recipe_map = {r.id: r for r in recipes}
    shop = shopping_list(
        list(month.slots[:14]), recipe_map, staples, 7, household, commodities, resolver
    )
    return canonical_bytes(
        {"plan": month, "shopping": shop, "budget": budget_impact(month.total, budget)}
    )


@given(
    prices=st.fixed_dictionaries({c: st.integers(1000, 200_000) for c in IDS}),
    budget=st.integers(0, 2_000_000),
    adults=st.integers(1, 3),
    children=st.integers(0, 3),
)
@settings(max_examples=60, deadline=None)
def test_p9_identical_input_identical_bytes(prices, budget, adults, children) -> None:
    first = _build(prices, budget, adults, children, reverse=False)
    second = _build(prices, budget, adults, children, reverse=False)
    third = _build(prices, budget, adults, children, reverse=True)
    assert first == second
    assert first == third
