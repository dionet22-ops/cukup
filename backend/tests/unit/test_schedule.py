"""Unit tests for engine/schedule.py (spec superapp-v1 task 2.1). Fictional fixtures."""

from __future__ import annotations

import pytest

from app.engine.money import EngineValidationError
from app.engine.prices import make_resolver
from app.engine.schedule import (
    ScheduleSlotIn,
    cost_schedule,
    remaining_budget,
    schedule_delta,
    sum_purchases,
)
from app.engine.units import Commodity, Household, Recipe, RecipeLine

COMMODITIES = {
    "ayam": Commodity("ayam", "Ayam", "Chicken", "g", "protein"),
    "telur": Commodity("telur", "Telur", "Egg", "pcs", "protein"),
    "minyak": Commodity("minyak", "Minyak", "Oil", "ml", "pantry"),
}
RECIPES = {
    "r1": Recipe("r1", "Satu", "One", lines=(RecipeLine("ayam", 140),)),
    "r2": Recipe("r2", "Dua", "Two", lines=(RecipeLine("telur", 2), RecipeLine("minyak", 30))),
}
# adults 2 + children 2 at 500 permille = 3000 permille
HOUSEHOLD = Household("h", adults=2, children=2, child_factor_permille=500)


def _resolver(snapshot: dict[str, int]):
    return make_resolver(snapshot, {}, {}, "2026-11")


def _slot(d="2026-11-02", meal="siang", rid="r1", p=1) -> ScheduleSlotIn:
    return ScheduleSlotIn(date=d, meal=meal, recipe_id=rid, portions=p)


def _cost(slots, snapshot=None):
    snap = {"ayam": 99200, "telur": 2500, "minyak": 18000} if snapshot is None else snapshot
    return cost_schedule(slots, RECIPES, HOUSEHOLD, COMMODITIES, _resolver(snap))


def test_single_line_cost_matches_worked_example() -> None:
    result = _cost([_slot()])
    assert result.slots[0].cost == 41664
    assert result.total == 41664
    assert result.complete is True
    assert result.missing_commodity_ids == ()


def test_slot_lines_carry_quantity_cost_and_source() -> None:
    line = _cost([_slot(rid="r2", p=2)]).slots[0].lines
    assert [ln.commodity_id for ln in line] == ["telur", "minyak"]
    # factor 3000 * 2 portions = 6000 permille: telur 2 pcs -> 12 pcs, 2500*12 = 30000 per pcs
    assert (line[0].unit, line[0].qty_family_base, line[0].cost) == ("pcs", 12, 30000)
    # minyak 30 ml -> 180 ml, 18000*180/1000 = 3240
    assert (line[1].unit, line[1].qty_family_base, line[1].cost) == ("ml", 180, 3240)
    assert line[0].source_tag == "snapshot" and line[0].price_per_ref_unit == 2500


def test_slot_line_without_price_has_no_cost() -> None:
    slot = _cost([_slot(rid="r2")], snapshot={"telur": 2500}).slots[0]
    minyak = next(ln for ln in slot.lines if ln.commodity_id == "minyak")
    assert (minyak.cost, minyak.price_per_ref_unit, minyak.source_tag) == (None, None, None)
    assert slot.cost == sum(ln.cost for ln in slot.lines if ln.cost is not None)


def test_portions_scale_the_household_factor() -> None:
    assert _cost([_slot(p=2)]).total == 83328


def test_total_is_sum_of_slots_and_slots_are_sorted() -> None:
    result = _cost(
        [
            _slot("2026-11-03", "pagi", "r2"),
            _slot("2026-11-02", "malam", "r1"),
            _slot("2026-11-02", "pagi", "r1"),
        ]
    )
    assert [(s.date, s.meal) for s in result.slots] == [
        ("2026-11-02", "pagi"),
        ("2026-11-02", "malam"),
        ("2026-11-03", "pagi"),
    ]
    assert result.total == sum(s.cost for s in result.slots)
    # r2: telur per pcs 2500*2*3000/1000 = 15000; minyak 18000*30*3000/1e6 = 1620
    assert result.slots[2].cost == 15000 + 1620


def test_missing_price_is_listed_and_adds_no_value() -> None:
    result = _cost([_slot(rid="r2")], snapshot={"telur": 2500})
    slot = result.slots[0]
    assert slot.cost == 15000
    assert slot.complete is False
    assert slot.missing_commodity_ids == ("minyak",)
    assert result.complete is False
    assert result.missing_commodity_ids == ("minyak",)


@pytest.mark.parametrize(
    "bad",
    [
        _slot(rid="nope"),
        _slot(p=0),
        _slot(p=-1),
        _slot(meal="sore"),
        _slot(d="2026-13-01"),
        _slot(d="2026-11-2"),
        _slot(d="20261102"),
    ],
)
def test_invalid_slot_raises(bad: ScheduleSlotIn) -> None:
    with pytest.raises(EngineValidationError):
        _cost([_slot("2026-11-01"), bad])


def test_duplicate_date_meal_raises() -> None:
    with pytest.raises(EngineValidationError):
        _cost([_slot(), _slot(rid="r2")])


def test_unknown_commodity_in_recipe_raises() -> None:
    recipes = {"x": Recipe("x", "X", "X", lines=(RecipeLine("ghost", 1),))}
    with pytest.raises(EngineValidationError):
        cost_schedule([_slot(rid="x")], recipes, HOUSEHOLD, COMMODITIES, _resolver({"ghost": 1}))


def test_empty_schedule_is_zero_and_complete() -> None:
    result = _cost([])
    assert (result.total, result.complete, result.slots) == (0, True, ())


def test_schedule_delta_is_signed_difference() -> None:
    a = _cost([_slot(p=2)])
    b = _cost([_slot(p=1)])
    assert schedule_delta(a, b) == 41664
    assert schedule_delta(b, a) == -41664


def test_remaining_budget() -> None:
    assert remaining_budget(3_000_000, 1_250_000) == 1_750_000
    assert remaining_budget(100, 250) == -150


def test_sum_purchases() -> None:
    assert sum_purchases([]) == 0
    assert sum_purchases([100, 250, 0]) == 350
    assert sum_purchases((7,)) == 7


@pytest.mark.parametrize("amounts", [[-1], [1, -5], [True], [1.5], ["3"], [None]])
def test_sum_purchases_rejects_invalid(amounts: list) -> None:
    with pytest.raises(EngineValidationError):
        sum_purchases(amounts)


@pytest.mark.parametrize("budget,spend", [(-1, 0), (0, -1), (True, 0), (0, True)])
def test_remaining_budget_rejects_negative(budget: int, spend: int) -> None:
    with pytest.raises(EngineValidationError):
        remaining_budget(budget, spend)


# --------------------------------------------------------------------------- schedule_needs
# (spec superapp-v1 task 2.3)


def _needs(slots, snapshot=None, owned=None):
    from app.engine.schedule import schedule_needs

    snap = {"ayam": 99201, "telur": 2500, "minyak": 18000} if snapshot is None else snapshot
    return schedule_needs(slots, RECIPES, HOUSEHOLD, COMMODITIES, _resolver(snap), owned)


def test_week_start_is_monday() -> None:
    from app.engine.schedule import week_start_of

    assert week_start_of("2026-11-01") == "2026-10-26"  # Sunday
    assert week_start_of("2026-11-02") == "2026-11-02"  # Monday
    assert week_start_of("2026-11-08") == "2026-11-02"


def test_needs_merge_prices_the_merged_quantity_once() -> None:
    result = _needs([_slot("2026-11-02"), _slot("2026-11-09")])
    assert [w.week_start for w in result.weeks] == ["2026-11-02", "2026-11-09"]
    # each week: 140 g * 3 = 420 g -> 41664 (rounded down); two weeks priced separately = 83328
    assert [w.needs.total for w in result.weeks] == [41664, 41664]
    (line,) = result.merged.lines
    assert (line.commodity_id, line.unit, line.total_qty_base, line.qty_family_base) == (
        "ayam",
        "g",
        280,
        840,
    )
    assert line.cost == 83329  # one rounding on 840 g, not the sum of weekly roundings
    assert result.merged.total == 83329
    assert result.subtracted == ()


def test_needs_sums_portions_and_keeps_units_apart() -> None:
    result = _needs([_slot("2026-11-02", "pagi", "r2", 2), _slot("2026-11-03", "pagi", "r2", 1)])
    by_id = {ln.commodity_id: ln for ln in result.merged.lines}
    assert by_id["telur"].unit == "pcs" and by_id["minyak"].unit == "ml"
    assert by_id["telur"].total_qty_base == 6
    assert result.merged.total == sum(ln.cost for ln in result.merged.lines)
    assert [ln.commodity_id for ln in result.merged.lines] == ["minyak", "telur"]


def test_needs_owned_removes_and_reports_subtracted() -> None:
    slots = [_slot("2026-11-02", "pagi", "r2", 1)]
    full = _needs(slots)
    result = _needs(slots, owned={"telur", "tidak_ada"})
    assert [ln.commodity_id for ln in result.merged.lines] == ["minyak"]
    assert [ln.commodity_id for ln in result.subtracted] == ["telur"]
    assert result.subtracted[0] == next(
        ln for ln in full.merged.lines if ln.commodity_id == "telur"
    )
    assert result.merged.total + (result.subtracted[0].cost or 0) == full.merged.total
    assert [ln.commodity_id for ln in result.weeks[0].needs.lines] == ["minyak"]


def test_needs_without_owned_removes_nothing() -> None:
    slots = [_slot("2026-11-02", "pagi", "r2", 1)]
    assert _needs(slots, owned=set()) == _needs(slots)


def test_needs_missing_price_is_not_zero() -> None:
    result = _needs([_slot("2026-11-02", "pagi", "r2", 1)], snapshot={"minyak": 18000})
    telur = next(ln for ln in result.merged.lines if ln.commodity_id == "telur")
    assert telur.cost is None and telur.price_per_ref_unit is None
    assert result.merged.complete is False
    assert result.merged.missing_commodity_ids == ("telur",)
    assert result.merged.total == sum(ln.cost for ln in result.merged.lines if ln.cost is not None)


def test_needs_invalid_input_raises() -> None:
    with pytest.raises(EngineValidationError):
        _needs([_slot(rid="nope")])
    with pytest.raises(EngineValidationError):
        _needs([_slot(), _slot()])
    with pytest.raises(EngineValidationError):
        _needs([_slot(p=0)])
