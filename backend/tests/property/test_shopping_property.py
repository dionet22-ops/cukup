"""Property-based tests for shopping.py.

P12: Shopping list total == Σ line costs (reconciliation).

Validates: Requirements 11
"""

from __future__ import annotations

from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.planner import SlotAssignment, StapleSetting
from app.engine.prices import PriceResolver
from app.engine.shopping import shopping_list
from app.engine.units import Commodity, Household, Recipe, RecipeLine, SwapRule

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
        SlotAssignment(slot_index=i, day=i, recipe_id="synthetic", cost=0) for i in range(num_slots)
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


# ---------------------------------------------------------------------------
# Property 1: Shopping quantities follow the swapped-recipe model
# ---------------------------------------------------------------------------

_ALL_IDS = ["c0", "c1", "c2", "c3", "c4", "c5"]
_RECIPE_IDS = ["r0", "r1", "r2"]


@st.composite
def _swap_scenario(draw: st.DrawFn) -> dict:
    """Draw recipes, one swap rule per recipe, slots, staples and accepted ids."""
    n_recipes = draw(st.integers(min_value=1, max_value=3))
    recipes: dict[str, Recipe] = {}
    rules: dict[str, SwapRule] = {}
    for i in range(n_recipes):
        rid = _RECIPE_IDS[i]
        cids = draw(st.lists(st.sampled_from(_ALL_IDS[:4]), min_size=1, max_size=4, unique=True))
        lines = tuple(
            RecipeLine(commodity_id=c, qty_base=draw(st.integers(1, 5_000))) for c in cids
        )
        recipes[rid] = Recipe(id=rid, name_id=rid, name_en=rid, lines=lines)
        rule_id = f"rule_{i}"
        rules[rule_id] = SwapRule(
            id=rule_id,
            from_commodity=draw(st.sampled_from(cids)),
            to_commodity=draw(st.sampled_from(_ALL_IDS)),
            ratio_permille=draw(st.integers(100, 1500)),
        )

    slots: list[SlotAssignment] = []
    for idx in range(draw(st.integers(1, 10))):
        i = draw(st.integers(0, n_recipes - 1))
        swapped = draw(st.booleans())
        slots.append(
            SlotAssignment(
                slot_index=idx,
                day=idx,
                recipe_id=_RECIPE_IDS[i],
                cost=0,
                swap_rule_id=f"rule_{i}" if swapped else None,
            )
        )

    staple_ids = draw(st.lists(st.sampled_from(_ALL_IDS), max_size=2, unique=True))
    staples = tuple(
        StapleSetting(commodity_id=c, qty_base_per_portion_per_day=draw(st.integers(1, 300)))
        for c in staple_ids
    )

    swap_action_ids = sorted(
        {f"swap:{s.recipe_id}:{s.swap_rule_id}" for s in slots if s.swap_rule_id}
    )
    accepted = draw(
        st.one_of(
            st.none(),
            st.sets(st.sampled_from(swap_action_ids)) if swap_action_ids else st.just(set()),
        )
    )
    return {
        "recipes": recipes,
        "rules": rules,
        "slots": slots,
        "staples": staples,
        "accepted": None if accepted is None else frozenset(accepted),
        "days": draw(st.integers(1, 7)),
        "prices": {c: draw(st.integers(1, 200_000)) for c in _ALL_IDS},
        "adults": draw(st.integers(1, 3)),
        "children": draw(st.integers(0, 3)),
    }


# Feature: bento-ui, Property 1
@given(sc=_swap_scenario())
@settings(max_examples=100)
def test_bento_p1_quantities_follow_swapped_recipe_model(sc: dict) -> None:
    """Property 1: Shopping quantities follow the swapped-recipe model.

    Feature: bento-ui, Property 1
    Validates: Requirements 1.1, 1.2, 1.3, 1.5, 2.3
    """
    commodities = {
        c: Commodity(id=c, name_id=c, name_en=c, base_unit="g", category="test") for c in _ALL_IDS
    }
    resolver = PriceResolver(
        snapshot_prices=sc["prices"],
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )
    household = Household(
        id="hh", adults=sc["adults"], children=sc["children"], child_factor_permille=500
    )

    result = shopping_list(
        week_slots=sc["slots"],
        recipes=sc["recipes"],
        staples=sc["staples"],
        days_in_week=sc["days"],
        household=household,
        commodities=commodities,
        resolver=resolver,
        swap_rules=sc["rules"],
        accepted_swap_ids=sc["accepted"],
    )

    # Independent model of the swapped-recipe quantities.
    expected: dict[str, int] = {}
    for slot in sc["slots"]:
        rule = None
        if slot.swap_rule_id is not None:
            action_id = f"swap:{slot.recipe_id}:{slot.swap_rule_id}"
            if sc["accepted"] is None or action_id in sc["accepted"]:
                rule = sc["rules"][slot.swap_rule_id]
        for line in sc["recipes"][slot.recipe_id].lines:
            if rule is not None and line.commodity_id == rule.from_commodity:
                cid = rule.to_commodity
                qty = (line.qty_base * rule.ratio_permille + 500) // 1000
            else:
                cid, qty = line.commodity_id, line.qty_base
            expected[cid] = expected.get(cid, 0) + qty
    for st_ in sc["staples"]:
        expected[st_.commodity_id] = (
            expected.get(st_.commodity_id, 0) + st_.qty_base_per_portion_per_day * sc["days"]
        )

    assert {sl.commodity_id: sl.total_qty_base for sl in result.lines} == expected


# ---------------------------------------------------------------------------
# Properties 2 and 3: rounding reconciliation, determinism, ordering
# ---------------------------------------------------------------------------


def _run_shopping(sc: dict, slots: list[SlotAssignment] | None = None):
    """Run shopping_list on a drawn scenario (all commodities in grams)."""
    commodities = {
        c: Commodity(id=c, name_id=c, name_en=c, base_unit="g", category="test") for c in _ALL_IDS
    }
    resolver = PriceResolver(
        snapshot_prices=sc["prices"],
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )
    household = Household(
        id="hh", adults=sc["adults"], children=sc["children"], child_factor_permille=500
    )
    return shopping_list(
        week_slots=sc["slots"] if slots is None else slots,
        recipes=sc["recipes"],
        staples=sc["staples"],
        days_in_week=sc["days"],
        household=household,
        commodities=commodities,
        resolver=resolver,
        swap_rules=sc["rules"],
        accepted_swap_ids=sc["accepted"],
    )


# Feature: bento-ui, Property 2
@given(sc=_swap_scenario())
@settings(max_examples=100)
def test_bento_p2_total_equals_sum_of_once_rounded_lines(sc: dict) -> None:
    """Property 2: Total equals the sum of once-rounded lines.

    Feature: bento-ui, Property 2
    Validates: Requirements 1.6
    """
    result = _run_shopping(sc)
    portion = sc["adults"] * 1000 + sc["children"] * 500
    ref_size = 1000  # all test commodities use grams (reference size 1000 g)

    for line in result.lines:
        # polish-v2 C02: the family quantity is rounded once, then the cost is
        # computed from it with one more half-up rounding per line.
        q = line.total_qty_base * portion
        assert line.qty_family_base == (2 * q + 1000) // 2000
        numerator = line.price_per_ref_unit * line.qty_family_base
        assert line.cost == (2 * numerator + ref_size) // (2 * ref_size)
    assert result.total == sum(line.cost for line in result.lines)


# Feature: bento-ui, Property 3
@given(sc=_swap_scenario(), data=st.data())
@settings(max_examples=100)
def test_bento_p3_deterministic_sorted_and_slot_order_independent(
    sc: dict, data: st.DataObject
) -> None:
    """Property 3: Output is deterministic, sorted and independent of slot order.

    Feature: bento-ui, Property 3
    Validates: Requirements 1.8
    """
    first = _run_shopping(sc)
    second = _run_shopping(sc)
    assert first == second

    ids = [line.commodity_id for line in first.lines]
    assert ids == sorted(ids)

    shuffled = data.draw(st.permutations(sc["slots"]))
    assert _run_shopping(sc, list(shuffled)) == first


# ---------------------------------------------------------------------------
# Property 4: unknown swap target commodity is rejected by name
# ---------------------------------------------------------------------------


# Feature: bento-ui, Property 4
@given(
    missing_suffix=st.text(alphabet="abcdefghij", min_size=1, max_size=8),
    qty=st.integers(1, 5_000),
    ratio=st.integers(100, 1500),
    extra_slots=st.integers(0, 3),
    accept_explicitly=st.booleans(),
)
@settings(max_examples=100)
def test_bento_p4_unknown_swap_target_rejected_by_name(
    missing_suffix: str,
    qty: int,
    ratio: int,
    extra_slots: int,
    accept_explicitly: bool,
) -> None:
    """Property 4: Unknown swap target commodity is rejected by name.

    Feature: bento-ui, Property 4
    Validates: Requirements 1.9
    """
    import pytest

    from app.engine.money import EngineValidationError

    missing_id = f"zz_{missing_suffix}"  # never in the catalogue below
    commodities = {
        c: Commodity(id=c, name_id=c, name_en=c, base_unit="g", category="test") for c in _ALL_IDS
    }
    recipe = Recipe(
        id="r0",
        name_id="r0",
        name_en="r0",
        lines=(RecipeLine(commodity_id="c0", qty_base=qty),),
    )
    rule = SwapRule(
        id="rule_x",
        from_commodity="c0",
        to_commodity=missing_id,
        ratio_permille=ratio,
    )
    slots = [
        SlotAssignment(
            slot_index=i,
            day=i,
            recipe_id="r0",
            cost=0,
            swap_rule_id="rule_x" if i == extra_slots else None,
        )
        for i in range(extra_slots + 1)
    ]
    resolver = PriceResolver(
        snapshot_prices={c: 1_000 for c in _ALL_IDS},
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )
    household = Household(id="hh", adults=2, children=1, child_factor_permille=500)

    with pytest.raises(EngineValidationError) as exc:
        shopping_list(
            week_slots=slots,
            recipes={"r0": recipe},
            staples=(),
            days_in_week=7,
            household=household,
            commodities=commodities,
            resolver=resolver,
            swap_rules={"rule_x": rule},
            accepted_swap_ids=frozenset({"swap:r0:rule_x"}) if accept_explicitly else None,
        )
    assert missing_id in str(exc.value)


# ---------------------------------------------------------------------------
# Property 6: only accepted swaps change the list
# ---------------------------------------------------------------------------


def _action_id(slot: SlotAssignment) -> str:
    return f"swap:{slot.recipe_id}:{slot.swap_rule_id}"


# Feature: bento-ui, Property 6
@given(sc=_swap_scenario(), data=st.data())
@settings(max_examples=100)
def test_bento_p6_only_accepted_swaps_change_the_list(sc: dict, data: st.DataObject) -> None:
    """Property 6: Only accepted swaps change the list.

    Feature: bento-ui, Property 6
    Validates: Requirements 1.4, 9.6, 10.4
    """
    from dataclasses import replace

    all_ids = sorted({_action_id(s) for s in sc["slots"] if s.swap_rule_id})
    subset = frozenset(data.draw(st.sets(st.sampled_from(all_ids)))) if all_ids else frozenset()

    # Gating via accepted_swap_ids == clearing swap_rule_id on non-accepted slots.
    gated = _run_shopping({**sc, "accepted": subset})
    cleared_slots = [
        s if (s.swap_rule_id and _action_id(s) in subset) else replace(s, swap_rule_id=None)
        for s in sc["slots"]
    ]
    expected = _run_shopping({**sc, "accepted": None}, cleared_slots)
    assert gated == expected

    # Empty accepted set == baseline recipes (no swap info at all).
    baseline_slots = [replace(s, swap_rule_id=None) for s in sc["slots"]]
    baseline = _run_shopping({**sc, "accepted": None, "rules": {}}, baseline_slots)
    assert _run_shopping({**sc, "accepted": frozenset()}) == baseline


# ---------------------------------------------------------------------------
# polish-v2 Property 1: quantity and cost share one portion-scaled basis
# ---------------------------------------------------------------------------


# Feature: polish-v2, Property 1: Shopping line quantity and cost share one portion-scaled basis
@given(
    unit=base_unit_st,
    qty=st.integers(min_value=0, max_value=100_000),
    price=st.integers(min_value=1, max_value=2_000_000),
    adults=st.integers(min_value=0, max_value=6),
    children=st.integers(min_value=0, max_value=6),
    child_factor=st.integers(min_value=0, max_value=3000),
)
@settings(max_examples=100)
def test_polish_p1_line_quantity_and_cost_share_portion_basis(
    unit: str,
    qty: int,
    price: int,
    adults: int,
    children: int,
    child_factor: int,
) -> None:
    """Property 1: Shopping line quantity and cost share one portion-scaled basis.

    Feature: polish-v2, Property 1
    Validates: Requirements 1.1, 1.2, 1.4, 1.6
    """
    from app.engine.money import div_round_half_up
    from app.engine.units import REFERENCE_SIZE

    commodities = {
        "x": Commodity(id="x", name_id="x", name_en="x", base_unit=unit, category="test")  # type: ignore[arg-type]
    }
    recipe = Recipe(
        id="r", name_id="r", name_en="r", lines=(RecipeLine(commodity_id="x", qty_base=qty),)
    )
    resolver = PriceResolver(
        snapshot_prices={"x": price},
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )
    household = Household(
        id="hh", adults=adults, children=children, child_factor_permille=child_factor
    )

    result = shopping_list(
        week_slots=[SlotAssignment(slot_index=0, day=0, recipe_id="r", cost=0)],
        recipes={"r": recipe},
        staples=(),
        days_in_week=1,
        household=household,
        commodities=commodities,
        resolver=resolver,
    )

    portion = adults * 1000 + children * child_factor
    assert len(result.lines) == 1
    line = result.lines[0]
    assert line.total_qty_base == qty  # unscaled input quantity
    assert line.qty_family_base == div_round_half_up(qty * portion, 1000)
    assert line.cost == div_round_half_up(line.qty_family_base * price, REFERENCE_SIZE[unit])


# ---------------------------------------------------------------------------
# polish-v2 Property 2: list total equals the sum of its line costs exactly
# ---------------------------------------------------------------------------


# Feature: polish-v2, Property 2: Shopping list total equals the sum of its line costs exactly
@given(
    sc=_swap_scenario(),
    adults=st.integers(min_value=0, max_value=6),
    children=st.integers(min_value=0, max_value=6),
    child_factor=st.integers(min_value=0, max_value=3000),
)
@settings(max_examples=100)
def test_polish_p2_total_equals_sum_of_line_costs(
    sc: dict, adults: int, children: int, child_factor: int
) -> None:
    """Property 2: Shopping list total equals the sum of its line costs exactly.

    Feature: polish-v2, Property 2
    Validates: Requirements 1.3, 1.7
    """
    commodities = {
        c: Commodity(id=c, name_id=c, name_en=c, base_unit="g", category="test") for c in _ALL_IDS
    }
    resolver = PriceResolver(
        snapshot_prices=sc["prices"],
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )
    household = Household(
        id="hh", adults=adults, children=children, child_factor_permille=child_factor
    )
    result = shopping_list(
        week_slots=sc["slots"],
        recipes=sc["recipes"],
        staples=sc["staples"],
        days_in_week=sc["days"],
        household=household,
        commodities=commodities,
        resolver=resolver,
        swap_rules=sc["rules"],
        accepted_swap_ids=sc["accepted"],
    )

    assert all(isinstance(line.cost, int) and line.cost >= 0 for line in result.lines)
    assert isinstance(result.total, int)
    assert result.total == sum(line.cost for line in result.lines)
