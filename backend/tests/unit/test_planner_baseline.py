"""Unit test: planner baseline_total and change details on the pinned demo data.

Demo household (2 adults + 2 children), snapshot nasional 2026-11, five fully priced favorites,
30 days x 2 slots, max 3 per week, rice (beras_medium_1) 150 g per portion per day.
Baseline total Rp1.391.358. The top-ranked action is ayam goreng bumbu kuning: daging_ayam_ras ->
tempe (swap_ayam_to_tempe_plant), saving Rp148.956 over its occurrences.
"""

from app.db.seed import load_catalog, load_price_context
from app.engine.planner import PlanRequest, StapleSetting, plan
from app.engine.prices import PriceResolver
from app.engine.units import Household


def _request(budget: int) -> PlanRequest:
    catalog = load_catalog()
    demo = catalog.demo
    ctx = load_price_context(demo["province"], "2026-11")
    return PlanRequest(
        household=Household(
            id=demo["id"],
            adults=demo["adults"],
            children=demo["children"],
            child_factor_permille=demo["child_factor_permille"],
        ),
        favorites=tuple(catalog.recipes[r] for r in demo["favorite_recipe_ids"]),
        swap_rules=catalog.swap_rules,
        commodities=catalog.commodities,
        resolver=PriceResolver(ctx.prices, catalog.reference_prices, {}, "2026-11"),
        budget=budget,
        days=30,
        slots_per_day=2,
        max_per_week=3,
        staples=(StapleSetting("beras_medium_1", 150),),
    )


def test_baseline_within_budget_has_equal_totals() -> None:
    result = plan(_request(3_000_000))
    assert (result.baseline_total, result.total, result.changes) == (1_391_358, 1_391_358, ())


def test_tight_budget_baseline_and_swap_details() -> None:
    result = plan(_request(1_331_358))
    assert result.baseline_total == 1_391_358
    assert result.total == 1_242_402 == result.baseline_total - 148_956
    (change,) = result.changes
    assert change.savings == 148_956
    assert change.kind == "swap"
    assert change.action_id == "swap:ayam_goreng_bumbu_kuning:swap_ayam_to_tempe_plant"
    assert (change.recipe_id, change.from_commodity, change.to_commodity, change.rule_id) == (
        "ayam_goreng_bumbu_kuning",
        "daging_ayam_ras",
        "tempe",
        "swap_ayam_to_tempe_plant",
    )


def test_demo_envelope_1_300_000_needs_one_change() -> None:
    result = plan(_request(1_300_000))
    assert result.feasible is True
    assert len(result.changes) == 1
    assert (result.baseline_total, result.total) == (1_391_358, 1_242_402)
