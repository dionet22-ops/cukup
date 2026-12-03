"""Property-based test: plan slot costs reconcile with the week shopping list.

Feature: bento-ui, Property 5: Week shopping total reconciles with plan slot
costs within tolerance.

Validates: Requirements 2.2, 2.4
"""

from __future__ import annotations

from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.planner import PlanRequest, StapleSetting, plan
from app.engine.prices import PriceResolver
from app.engine.shopping import shopping_list
from app.engine.units import REFERENCE_SIZE, Commodity, Household, Recipe, RecipeLine, SwapRule

_CIDS = ["c0", "c1", "c2", "c3", "c4", "c5"]
_RIDS = ["r0", "r1", "r2", "r3"]


@st.composite
def _scenario(draw: st.DrawFn) -> dict:
    units = draw(st.lists(st.sampled_from(["g", "ml", "pcs"]), min_size=6, max_size=6))
    commodities = {
        c: Commodity(id=c, name_id=c, name_en=c, base_unit=u, category="test")  # type: ignore[arg-type]
        for c, u in zip(_CIDS, units)
    }
    prices = {c: draw(st.integers(1, 200_000)) for c in _CIDS}

    n_recipes = draw(st.integers(1, 4))
    recipes: dict[str, Recipe] = {}
    for rid in _RIDS[:n_recipes]:
        lines = tuple(
            RecipeLine(
                commodity_id=draw(st.sampled_from(_CIDS[:5])), qty_base=draw(st.integers(1, 2_000))
            )
            for _ in range(draw(st.integers(1, 4)))
        )
        recipes[rid] = Recipe(
            id=rid,
            name_id=rid,
            name_en=rid,
            protein_tag=draw(st.sampled_from(["animal", "plant", "none"])),
            lines=lines,
        )

    rules: list[SwapRule] = []
    for i in range(draw(st.integers(1, 3))):
        rules.append(
            SwapRule(
                id=f"rule_{i}",
                from_commodity=draw(st.sampled_from(_CIDS[:4])),
                to_commodity=draw(st.sampled_from(_CIDS)),
                ratio_permille=draw(st.integers(100, 1500)),
            )
        )

    staple_ids = draw(st.lists(st.sampled_from(_CIDS), max_size=2, unique=True))
    staples = tuple(
        StapleSetting(commodity_id=c, qty_base_per_portion_per_day=draw(st.integers(1, 300)))
        for c in staple_ids
    )
    return {
        "commodities": commodities,
        "prices": prices,
        "recipes": recipes,
        "rules": tuple(rules),
        "staples": staples,
        "household": Household(
            id="hh",
            adults=draw(st.integers(1, 4)),
            children=draw(st.integers(0, 4)),
            child_factor_permille=draw(st.integers(0, 1000)),
        ),
        "days": draw(st.integers(7, 31)),
        "slots_per_day": draw(st.integers(1, 2)),
        "max_per_week": draw(st.integers(1, 3)),
        # Budget as a percentage of baseline; always below baseline to force changes.
        "budget_pct": draw(st.integers(5, 95)),
        "week": draw(st.integers(0, 4)),
    }


# Feature: bento-ui, Property 5: Week shopping total reconciles with plan slot costs
# within tolerance
@given(sc=_scenario())
@settings(max_examples=200, deadline=None)
def test_bento_p5_week_shopping_reconciles_with_plan(sc: dict) -> None:
    """Property 5: |shopping.total - (sum week slot costs + staple/day * days)| <= tolerance.

    Feature: bento-ui, Property 5
    Validates: Requirements 2.2, 2.4
    """
    resolver = PriceResolver(
        snapshot_prices=sc["prices"],
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )

    def build(budget: int) -> PlanRequest:
        return PlanRequest(
            household=sc["household"],
            favorites=tuple(sc["recipes"].values()),
            swap_rules=sc["rules"],
            commodities=sc["commodities"],
            resolver=resolver,
            budget=budget,
            days=sc["days"],
            slots_per_day=sc["slots_per_day"],
            max_per_week=sc["max_per_week"],
            staples=sc["staples"],
        )

    baseline = plan(build(10**15)).baseline_total
    month = plan(build(baseline * sc["budget_pct"] // 100))

    # Daily staple cost derived from the plan's own invariant.
    staple_per_day, rem = divmod(month.total - sum(s.cost for s in month.slots), sc["days"])
    assert rem == 0

    spd = sc["slots_per_day"]
    first_day = 7 * sc["week"]
    week_slots = [s for s in month.slots if first_day <= s.day <= first_day + 6]
    if not week_slots:
        return
    days_in_week = len({s.day for s in week_slots})

    result = shopping_list(
        week_slots=week_slots,
        recipes=sc["recipes"],
        staples=sc["staples"],
        days_in_week=days_in_week,
        household=sc["household"],
        commodities=sc["commodities"],
        resolver=resolver,
        swap_rules={r.id: r for r in sc["rules"]},
        accepted_swap_ids=None,
    )

    # n_c: recipe-line terms per commodity after swaps, counted from the slots.
    rules = {r.id: r for r in sc["rules"]}
    n_c: dict[str, int] = {}
    for slot in week_slots:
        rule = rules[slot.swap_rule_id] if slot.swap_rule_id is not None else None
        for line in sc["recipes"][slot.recipe_id].lines:
            cid = (
                rule.to_commodity
                if rule and line.commodity_id == rule.from_commodity
                else line.commodity_id
            )
            n_c[cid] = n_c.get(cid, 0) + 1
    s_c = {s.commodity_id: 1 for s in sc["staples"]}
    # Per commodity: half a rupiah per summed term (plan rounds per recipe line)
    # plus the cost of rounding the family quantity to a whole base unit
    # (polish-v2 2.1): at most half a base unit * price per base unit.
    tolerance = sum(
        (n_c.get(c, 0) + s_c.get(c, 0) * days_in_week + 1) // 2
        + sc["prices"][c] // (2 * REFERENCE_SIZE[sc["commodities"][c].base_unit])
        + 1
        for c in set(n_c) | set(s_c)
    )

    expected = sum(s.cost for s in week_slots) + staple_per_day * days_in_week
    assert result.total == sum(line.cost for line in result.lines)
    assert abs(result.total - expected) <= tolerance, (
        f"total={result.total} expected={expected} tolerance={tolerance} spd={spd}"
    )
