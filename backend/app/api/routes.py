"""routes.py — Thin routers: validate -> call engine -> serialize canonical JSON.

No money arithmetic here. All responses that contain money carry `currency`, `province`,
`period` and `price_snapshot_id`.
"""

from __future__ import annotations

import dataclasses
from typing import Any

from fastapi import APIRouter, Query, Response

from app.api.errors import MissingPrices
from app.api.schemas import (
    BreathingRoomRequest,
    BudgetRemainingRequest,
    BudgetRequest,
    DeltaRequest,
    DishCostRequest,
    ExplainRequest,
    HoursRequest,
    HouseholdIn,
    MonthlyImpactRequest,
    MoversRequest,
    PlanIn,
    RankingRequest,
    ScheduleCostRequest,
    ScheduleNeedsRequest,
    ScheduleSlotRequest,
    ShoppingRequest,
    SwapRequest,
)
from app.db.seed import Catalog, PriceContext, load_catalog, load_price_context
from app.engine.budget import budget_impact
from app.engine.costing import recipe_cost
from app.engine.delta import compare, rank_deltas
from app.engine.dompet import breathing_room_from_ranges, food_envelopes
from app.engine.market import market_movers
from app.engine.money import EngineValidationError
from app.engine.naming import display_name
from app.engine.planner import PlanRequest, StapleSetting, plan
from app.engine.prices import MissingPriceError, PriceResolver
from app.engine.schedule import (
    NeedsList,
    ScheduleSlotIn,
    cost_schedule,
    remaining_budget,
    schedule_delta,
    schedule_needs,
    sum_purchases,
)
from app.engine.serialize import canonical_json, to_plain
from app.engine.shopping import shopping_list
from app.engine.swaps import evaluate, evaluate_all, monthly_impact
from app.engine.tunda import hours_of_work
from app.engine.units import Household, Recipe
from app.explain.service import explain

router = APIRouter(prefix="/api/v1")

_BADGES = {"snapshot": "official", "reference": "reference_estimate", "user_override": "yours"}


# --------------------------------------------------------------------------- helpers


def _json(payload: Any) -> Response:
    """Serialize engine output as canonical (byte-stable) JSON."""
    return Response(content=canonical_json(payload), media_type="application/json")


def _badges(node: Any) -> Any:
    """Add a UI provenance badge next to every source tag (also inside engine dataclasses)."""
    if dataclasses.is_dataclass(node) and not isinstance(node, type):
        node = to_plain(node)
    if isinstance(node, dict):
        out = {k: _badges(v) for k, v in node.items()}
        if "source_tag" in node:
            out["badge"] = _BADGES.get(node["source_tag"], "reference_estimate")
        if "source_tag_now" in node:
            out["badge_now"] = _BADGES.get(node["source_tag_now"], "reference_estimate")
        return out
    if isinstance(node, list):
        return [_badges(v) for v in node]
    return node


def _meta(ctx: PriceContext) -> dict[str, Any]:
    return {
        "currency": "IDR",
        "province": ctx.province,
        "period": ctx.period,
        "price_snapshot_id": ctx.snapshot_id,
    }


def _household(h: HouseholdIn) -> Household:
    return Household(
        id=h.id,
        adults=h.adults,
        children=h.children,
        child_factor_permille=h.child_factor_permille,
    )


def _resolver(
    ctx: PriceContext, catalog: Catalog, overrides: dict[str, int] | None = None
) -> PriceResolver:
    return PriceResolver(ctx.prices, catalog.reference_prices, dict(overrides or {}), ctx.period)


def _recipes(catalog: Catalog, ids: list[str]) -> list[Recipe]:
    unknown = sorted({i for i in ids if i not in catalog.recipes})
    if unknown:
        raise EngineValidationError(f"unknown recipe ids: {', '.join(unknown)}")
    return [catalog.recipes[i] for i in ids]


def _ensure_prices(resolver: PriceResolver, commodity_ids: set[str]) -> None:
    """Raise MissingPrices listing every unpriced commodity (HTTP 409)."""
    missing = []
    for cid in sorted(commodity_ids):
        try:
            resolver.resolve(cid)
        except MissingPriceError:
            missing.append(cid)
    if missing:
        raise MissingPrices(missing)


def _recipe_commodities(recipes: list[Recipe]) -> set[str]:
    return {line.commodity_id for r in recipes for line in r.lines}


def _names(catalog: Catalog, recipe_id: str | None, rule_id: str | None) -> dict[str, str]:
    """Display names (id/en) of a dish after one swap rule, from the engine's `display_name`.

    Without a rule (or an unknown recipe/rule) the names are the original ones. No arithmetic.
    """
    recipe = catalog.recipes.get(recipe_id) if recipe_id else None
    if recipe is None:
        return {}
    rules = [r for r in catalog.swap_rules if r.id == rule_id] if rule_id else []
    return {
        "display_name_id": display_name(recipe, rules, "id", catalog.commodities),
        "display_name_en": display_name(recipe, rules, "en", catalog.commodities),
    }


def _plan_payload(month: Any, catalog: Catalog) -> dict[str, Any]:
    """Plain month plan with display names on every slot and on every swap change."""
    plain = to_plain(month)
    for slot in plain["slots"]:
        slot.update(_names(catalog, slot["recipe_id"], slot.get("swap_rule_id")))
    for change in plain["changes"]:
        if change.get("kind") == "swap":
            change.update(_names(catalog, change.get("recipe_id"), change.get("rule_id")))
    return plain


class _PlanBundle:
    """A computed plan plus the objects other endpoints need."""

    def __init__(self, req: PlanIn) -> None:
        self.catalog = load_catalog()
        self.ctx = load_price_context(req.province, req.period)
        self.household = _household(req.household)
        self.resolver = _resolver(self.ctx, self.catalog, req.user_overrides)
        self.favorites = tuple(_recipes(self.catalog, req.favorite_recipe_ids))
        self.staples = tuple(
            StapleSetting(s.commodity_id, s.qty_base_per_portion_per_day) for s in req.staples
        )
        unknown = sorted(
            s.commodity_id for s in self.staples if s.commodity_id not in self.catalog.commodities
        )
        if unknown:
            raise EngineValidationError(f"unknown staple commodities: {', '.join(unknown)}")
        needed = _recipe_commodities(list(self.favorites)) | {s.commodity_id for s in self.staples}
        _ensure_prices(self.resolver, needed)
        self.days = req.days
        self.month = plan(
            PlanRequest(
                household=self.household,
                favorites=self.favorites,
                swap_rules=self.catalog.swap_rules,
                commodities=self.catalog.commodities,
                resolver=self.resolver,
                budget=req.budget,
                days=req.days,
                slots_per_day=req.slots_per_day,
                max_per_week=req.max_per_week,
                staples=self.staples,
            )
        )


# --------------------------------------------------------------------------- reference data


@router.get("/recipes")
def list_recipes() -> Response:
    """List seed recipes (onboarding gallery, Buku Resep) with cooking steps in both languages."""
    catalog = load_catalog()
    rows = [
        {
            "id": r.id,
            "name_id": r.name_id,
            "name_en": r.name_en,
            "tags": list(r.tags),
            "protein_tag": r.protein_tag,
            "commodity_ids": sorted({line.commodity_id for line in r.lines}),
            # Recipe line order (first occurrence), for the card ingredient teaser.
            "ingredient_ids": list(dict.fromkeys(line.commodity_id for line in r.lines)),
            "steps_id": catalog.recipe_steps.get(r.id, {}).get("steps_id", []),
            "steps_en": catalog.recipe_steps.get(r.id, {}).get("steps_en", []),
        }
        for r in sorted(catalog.recipes.values(), key=lambda r: r.id)
    ]
    return _json({"recipes": rows})


@router.get("/commodities")
def list_commodities() -> Response:
    """List commodities with names and base units (for display)."""
    catalog = load_catalog()
    rows = [
        {
            "id": c.id,
            "name_id": c.name_id,
            "name_en": c.name_en,
            "base_unit": c.base_unit,
            "category": c.category,
        }
        for c in sorted(catalog.commodities.values(), key=lambda c: c.id)
    ]
    return _json({"commodities": rows})


@router.get("/demo/household")
def demo_household() -> Response:
    """Return the fictional demo household (Sari persona) with pinned snapshot ids."""
    return _json({"household": load_catalog().demo})


# --------------------------------------------------------------------------- prices


@router.get("/prices")
def get_prices(
    province: str = Query(pattern=r"^[a-z0-9_-]{1,40}$"),
    period: str = Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$"),
) -> Response:
    """Resolved prices with source badges for every catalogue commodity."""
    catalog = load_catalog()
    ctx = load_price_context(province, period)
    resolver = _resolver(ctx, catalog)
    rows, missing = [], []
    for cid in sorted(catalog.commodities):
        commodity = catalog.commodities[cid]
        try:
            resolved = resolver.resolve(cid)
        except MissingPriceError:
            missing.append(cid)
            continue
        row = to_plain(resolved)
        row.update(
            name_id=commodity.name_id, name_en=commodity.name_en, base_unit=commodity.base_unit
        )
        rows.append(row)
    return _json(_badges({**_meta(ctx), "prices": rows, "missing": missing}))


# --------------------------------------------------------------------------- dishes


@router.post("/dishes/cost")
def dish_cost(req: DishCostRequest) -> Response:
    """Cost of each requested dish for the household."""
    catalog = load_catalog()
    ctx = load_price_context(req.province, req.period)
    resolver = _resolver(ctx, catalog, req.user_overrides)
    recipes = _recipes(catalog, req.recipe_ids)
    _ensure_prices(resolver, _recipe_commodities(recipes))
    household = _household(req.household)
    dishes = []
    for recipe in recipes:
        row = to_plain(recipe_cost(recipe, household, catalog.commodities, resolver))
        row.update(name_id=recipe.name_id, name_en=recipe.name_en)
        row.update(_names(catalog, recipe.id, None))
        dishes.append(row)
    return _json(_badges({**_meta(ctx), "dishes": dishes}))


@router.post("/dishes/{recipe_id}/delta")
def dish_delta(recipe_id: str, req: DeltaRequest) -> Response:
    """Cost change of one dish between two periods, with ranked cost drivers."""
    catalog = load_catalog()
    recipe = _recipes(catalog, [recipe_id])[0]
    ctx_prev = load_price_context(req.province, req.period_prev)
    ctx_now = load_price_context(req.province, req.period_now)
    # A user's own price applies to both periods: it is the best known price, so it adds no change.
    res_prev = _resolver(ctx_prev, catalog, req.user_overrides)
    res_now = _resolver(ctx_now, catalog, req.user_overrides)
    needed = _recipe_commodities([recipe])
    _ensure_prices(res_prev, needed)
    _ensure_prices(res_now, needed)
    household = _household(req.household)
    delta = compare(
        recipe_cost(recipe, household, catalog.commodities, res_prev),
        recipe_cost(recipe, household, catalog.commodities, res_now),
    )
    return _json(
        {
            **_meta(ctx_now),
            "period_prev": ctx_prev.period,
            "price_snapshot_id_prev": ctx_prev.snapshot_id,
            "recipe_name_id": recipe.name_id,
            "recipe_name_en": recipe.name_en,
            **_names(catalog, recipe.id, None),
            "delta": delta,
        }
    )


@router.post("/dishes/ranking")
def dish_ranking(req: RankingRequest) -> Response:
    """Dishes ranked by cost change (engine order). Unpriced dishes are listed, not errors."""
    catalog = load_catalog()
    if len(set(req.recipe_ids)) != len(req.recipe_ids):
        raise EngineValidationError("recipe_ids must be unique")
    recipes = _recipes(catalog, req.recipe_ids)
    ctx_prev = load_price_context(req.province, req.period_prev)
    ctx_now = load_price_context(req.province, req.period_now)
    res_prev = _resolver(ctx_prev, catalog, req.user_overrides)
    res_now = _resolver(ctx_now, catalog, req.user_overrides)
    household = _household(req.household)

    deltas, unpriced = [], []
    for recipe in recipes:
        missing = sorted(
            {
                line.commodity_id
                for line in recipe.lines
                for resolver in (res_prev, res_now)
                if not _can_resolve(resolver, line.commodity_id)
            }
        )
        if missing:
            unpriced.append(
                {
                    "recipe_id": recipe.id,
                    "name_id": recipe.name_id,
                    "name_en": recipe.name_en,
                    "commodity_ids": missing,
                }
            )
            continue
        deltas.append(
            compare(
                recipe_cost(recipe, household, catalog.commodities, res_prev),
                recipe_cost(recipe, household, catalog.commodities, res_now),
            )
        )

    ranked = []
    for delta in rank_deltas(deltas):
        recipe = catalog.recipes[delta.recipe_id]
        top = delta.drivers[0] if delta.drivers and delta.drivers[0].contribution != 0 else None
        ranked.append(
            {
                "recipe_id": recipe.id,
                "name_id": recipe.name_id,
                "name_en": recipe.name_en,
                "cost_prev": delta.cost_prev,
                "cost_now": delta.cost_now,
                "delta_rupiah": delta.delta_rupiah,
                "delta_bps": delta.delta_bps,
                "top_driver_commodity_id": top.commodity_id if top else None,
            }
        )
    return _json(
        {
            **_meta(ctx_now),
            "period_prev": ctx_prev.period,
            "price_snapshot_id_prev": ctx_prev.snapshot_id,
            "ranked": ranked,
            "unpriced": unpriced,
        }
    )


def _can_resolve(resolver: PriceResolver, commodity_id: str) -> bool:
    try:
        resolver.resolve(commodity_id)
    except MissingPriceError:
        return False
    return True


# --------------------------------------------------------------------------- swaps


@router.post("/swaps/evaluate")
def swaps_evaluate(req: SwapRequest) -> Response:
    """Positive-saving swaps for one dish (curated rules only)."""
    catalog = load_catalog()
    recipe = _recipes(catalog, [req.recipe_id])[0]
    ctx = load_price_context(req.province, req.period)
    resolver = _resolver(ctx, catalog, req.user_overrides)
    _ensure_prices(resolver, _recipe_commodities([recipe]))
    results = evaluate_all(
        recipe, list(catalog.swap_rules), _household(req.household), catalog.commodities, resolver
    )
    results.sort(key=lambda r: (-r.savings, r.rule_id))
    rows = []
    for result in results:
        row = to_plain(result)
        row.update(_names(catalog, recipe.id, result.rule_id))
        rows.append(row)
    return _json({**_meta(ctx), "recipe_id": recipe.id, "swaps": rows})


@router.post("/swaps/monthly-impact")
def swaps_monthly_impact(req: MonthlyImpactRequest) -> Response:
    """Monthly savings of one swap: savings per meal times the dish's meals in the plan."""
    bundle = _PlanBundle(req.plan)
    recipe = _recipes(bundle.catalog, [req.recipe_id])[0]
    rules = {r.id: r for r in bundle.catalog.swap_rules}
    if req.rule_id not in rules:
        raise EngineValidationError(f"unknown swap rule: {req.rule_id}")
    result = evaluate(
        recipe, rules[req.rule_id], bundle.household, bundle.catalog.commodities, bundle.resolver
    )
    if result is None:
        raise EngineValidationError(
            f"swap rule '{req.rule_id}' does not apply to '{recipe.id}' or saves nothing"
        )
    occurrences = sum(1 for slot in bundle.month.slots if slot.recipe_id == recipe.id)
    return _json(
        {
            **_meta(bundle.ctx),
            "recipe_id": recipe.id,
            "rule_id": req.rule_id,
            "cost_before": result.cost_before,
            "cost_after": result.cost_after,
            "savings_per_meal": result.savings,
            "occurrences": occurrences,
            "monthly_savings": monthly_impact(result.savings, occurrences),
        }
    )


# --------------------------------------------------------------------------- plan


@router.post("/plan")
def month_plan(req: PlanIn) -> Response:
    """Monthly plan within budget (deterministic; recomputed on every call)."""
    bundle = _PlanBundle(req)
    return _json(
        _badges({**_meta(bundle.ctx), "plan": _plan_payload(bundle.month, bundle.catalog)})
    )


@router.post("/plan/shopping-list")
def plan_shopping_list(req: ShoppingRequest) -> Response:
    """Shopping list for one 7-day slice of the plan (week_index is 0-based)."""
    bundle = _PlanBundle(req.plan)
    first_day = req.week_index * 7
    if first_day >= bundle.days:
        raise EngineValidationError(
            f"week_index {req.week_index} is outside the {bundle.days}-day plan"
        )
    days_in_week = min(7, bundle.days - first_day)
    week_slots = [s for s in bundle.month.slots if first_day <= s.day < first_day + days_in_week]
    swap_rules = {r.id: r for r in bundle.catalog.swap_rules}
    accepted = None if req.accepted_swaps is None else frozenset(req.accepted_swaps)
    # Applied swaps bring in their to_commodity, which must be priced (HTTP 409 otherwise).
    swap_targets = {
        swap_rules[s.swap_rule_id].to_commodity
        for s in week_slots
        if s.swap_rule_id in swap_rules
        and (accepted is None or f"swap:{s.recipe_id}:{s.swap_rule_id}" in accepted)
    }
    _ensure_prices(bundle.resolver, swap_targets)
    result = shopping_list(
        swap_rules=swap_rules,
        accepted_swap_ids=accepted,
        week_slots=week_slots,
        recipes=bundle.catalog.recipes,
        staples=bundle.staples,
        days_in_week=days_in_week,
        household=bundle.household,
        commodities=bundle.catalog.commodities,
        resolver=bundle.resolver,
    )
    return _json(
        _badges(
            {
                **_meta(bundle.ctx),
                "week_index": req.week_index,
                "days_in_week": days_in_week,
                "shopping_list": result,
            }
        )
    )


# --------------------------------------------------------------------------- market


@router.post("/market/movers")
def market_movers_route(req: MoversRequest) -> Response:
    """Price movers for the household's menu between period_prev and the plan period."""
    bundle = _PlanBundle(req.plan)
    ctx_prev = load_price_context(req.plan.province, req.period_prev)
    res_prev = _resolver(ctx_prev, bundle.catalog, req.plan.user_overrides)
    result = market_movers(
        snapshot_prev_id=ctx_prev.snapshot_id,
        snapshot_now_id=bundle.ctx.snapshot_id,
        resolver_prev=res_prev,
        resolver_now=bundle.resolver,
        favorites=bundle.favorites,
        plan_slots=bundle.month.slots,
        household=bundle.household,
        commodities=bundle.catalog.commodities,
    )
    return _json(
        _badges(
            {
                **_meta(bundle.ctx),
                "period_prev": ctx_prev.period,
                "price_snapshot_id_prev": ctx_prev.snapshot_id,
                "market": result,
            }
        )
    )


# --------------------------------------------------------------------------- budget / explain


@router.post("/budget/impact")
def budget_impact_route(req: BudgetRequest) -> Response:
    """Remaining and over-by for a plan total against a food envelope."""
    return _json(
        {
            "currency": "IDR",
            "metric": "cooking_budget_balance",
            "impact": budget_impact(req.plan_total, req.food_envelope),
        }
    )


@router.post("/dompet/breathing-room")
def dompet_breathing_room(req: BreathingRoomRequest) -> Response:
    """Breathing Room for the household (conservative when income or installments are ranges)."""
    envelopes = food_envelopes(req.food_budget, req.lauk_sayur_envelope, req.lauk_sayur_spend)
    result = breathing_room_from_ranges(
        req.income_low, req.income_high, req.installments_low, req.installments_high, envelopes
    )
    return _json({"currency": "IDR", "metric": "household_balance", "breathing_room": result})


@router.post("/tunda/hours-of-work")
def tunda_hours_of_work(req: HoursRequest) -> Response:
    """Wishlist prices in hours of work, in request order."""
    ids = [item.id for item in req.items]
    if len(set(ids)) != len(ids):
        raise EngineValidationError("item ids must be unique")
    results = [
        {
            "id": item.id,
            "hours": hours_of_work(item.price, req.monthly_income, req.work_hours_per_month),
        }
        for item in req.items
    ]
    return _json({"currency": "IDR", "results": results})


def _slots_in(rows: list[ScheduleSlotRequest]) -> list[ScheduleSlotIn]:
    return [ScheduleSlotIn(r.date, r.meal, r.recipe_id, r.portions) for r in rows]


def _schedule_recipes(catalog: Catalog, *slot_sets: list[ScheduleSlotRequest]) -> dict[str, Recipe]:
    ids = sorted({s.recipe_id for rows in slot_sets for s in rows})
    return {r.id: r for r in _recipes(catalog, ids)}


@router.post("/schedule/cost")
def schedule_cost_route(req: ScheduleCostRequest) -> Response:
    """Cost of a meal schedule; with ``compare_to`` also the signed ``delta`` (engine)."""
    catalog = load_catalog()
    ctx = load_price_context(req.province, req.period)
    resolver = _resolver(ctx, catalog, req.user_overrides)
    household = _household(req.household)
    sets = [req.slots] if req.compare_to is None else [req.slots, req.compare_to]
    recipes = _schedule_recipes(catalog, *sets)
    result = cost_schedule(_slots_in(req.slots), recipes, household, catalog.commodities, resolver)
    body: dict[str, Any] = {
        **_meta(ctx),
        "slots": result.slots,
        "total": result.total,
        "complete": result.complete,
        "missing_commodity_ids": result.missing_commodity_ids,
    }
    if req.compare_to is not None:
        other = cost_schedule(
            _slots_in(req.compare_to), recipes, household, catalog.commodities, resolver
        )
        body["compare_to_total"] = other.total
        body["compare_to_complete"] = other.complete
        body["delta"] = schedule_delta(result, other)
    plain = to_plain(body)
    for slot in plain["slots"]:
        # The schedule engine costs the dish as scheduled (no swap applied): original names.
        slot.update(_names(catalog, slot["recipe_id"], None))
    return _json(_badges(plain))


def _needs_body(needs: NeedsList) -> dict[str, Any]:
    return {
        "lines": list(needs.lines),
        "total": needs.total,
        "complete": needs.complete,
        "missing_commodity_ids": needs.missing_commodity_ids,
    }


@router.post("/schedule/needs")
def schedule_needs_route(req: ScheduleNeedsRequest) -> Response:
    """Needs list per calendar week and merged across weeks; ``owned`` removes commodities."""
    catalog = load_catalog()
    ctx = load_price_context(req.province, req.period)
    resolver = _resolver(ctx, catalog, req.user_overrides)
    recipes = _schedule_recipes(catalog, req.slots)
    result = schedule_needs(
        _slots_in(req.slots),
        recipes,
        _household(req.household),
        catalog.commodities,
        resolver,
        owned=None if req.owned is None else frozenset(req.owned),
    )
    return _json(
        _badges(
            {
                **_meta(ctx),
                "weeks": [
                    {"week_start": w.week_start, **_needs_body(w.needs)} for w in result.weeks
                ],
                "shopping_list": _needs_body(result.merged),
                "total": result.merged.total,
                "complete": result.merged.complete,
                "missing_commodity_ids": result.merged.missing_commodity_ids,
                "subtracted": list(result.subtracted),
            }
        )
    )


@router.post("/budget/remaining")
def budget_remaining_route(req: BudgetRemainingRequest) -> Response:
    """Kitchen budget minus actual spend only (never the plan estimate). May be negative."""
    if req.purchases is not None:
        spend = sum_purchases(req.purchases)
    else:
        spend = req.actual_spend if req.actual_spend is not None else sum_purchases([])
    return _json(
        {
            "currency": "IDR",
            "price_snapshot_id": None,
            "budget": req.budget,
            "actual_spend": spend,
            "remaining": remaining_budget(req.budget, spend),
        }
    )


@router.post("/explain")
def explain_route(req: ExplainRequest) -> Response:
    """Plain-language explanation of engine facts (number-guarded)."""
    result = explain(req.kind, req.facts, req.lang)
    return _json({"text": result.text, "provider": result.provider})
