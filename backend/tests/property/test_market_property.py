"""Property tests for market.py.

P13: movers sorted by abs(impact) desc then commodity_id asc.
Also: total_impact == Σ impact; commodity missing a price is never in movers.

Validates: Requirements 12
"""

from __future__ import annotations

from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.market import market_movers
from app.engine.planner import SlotAssignment
from app.engine.prices import PriceResolver
from app.engine.units import Commodity, Household, Recipe, RecipeLine

IDS = ["a", "b", "c", "d", "e", "f"]
COMMODITIES = {c: Commodity(id=c, name_id=c, name_en=c, base_unit="g", category="t") for c in IDS}


@st.composite
def _scenario(draw):
    qtys = draw(st.lists(st.integers(1, 5000), min_size=len(IDS), max_size=len(IDS)))
    prev = {c: draw(st.integers(1, 500_000)) for c in IDS if draw(st.booleans())}
    now = {c: draw(st.integers(1, 500_000)) for c in IDS if draw(st.booleans())}
    slots = draw(st.integers(1, 20))
    adults = draw(st.integers(1, 3))
    children = draw(st.integers(0, 3))
    return qtys, prev, now, slots, adults, children


@given(_scenario())
@settings(max_examples=150)
def test_p13_sorted_and_reconciled(s) -> None:
    qtys, prev, now, n_slots, adults, children = s
    recipe = Recipe(
        id="r",
        name_id="r",
        name_en="r",
        lines=tuple(RecipeLine(c, q) for c, q in zip(IDS, qtys)),
    )
    result = market_movers(
        "p",
        "n",
        PriceResolver(prev, {}, {}, "2026-10"),
        PriceResolver(now, {}, {}, "2026-11"),
        (recipe,),
        tuple(SlotAssignment(i, i, "r", 0) for i in range(n_slots)),
        Household(id="h", adults=adults, children=children),
        COMMODITIES,
    )
    keys = [(-abs(m.impact), m.commodity_id) for m in result.movers]
    assert keys == sorted(keys)
    assert result.total_impact == sum(m.impact for m in result.movers)
    in_both = set(prev) & set(now)
    assert {m.commodity_id for m in result.movers} == in_both
    assert {m.commodity_id for m in result.missing} == set(IDS) - in_both
    for m in result.movers:
        assert m.impact == m.cost_now - m.cost_prev
