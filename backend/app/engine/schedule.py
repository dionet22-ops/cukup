"""schedule.py — Cost a user-specified meal Schedule and remaining budget.

No I/O, no framework imports, no floats. All money is integer Rupiah.

Algorithm (per slot):
    portion_factor_permille = (adults*1000 + children*child_factor_permille) * portions
    line_cost = div_round_half_up(price * qty_base * portion_factor_permille, ref_size * 1000)
    slot cost = sum of rounded lines; schedule total = sum of slot costs.

A commodity without a price contributes no value, is listed in
``missing_commodity_ids`` and marks the slot (and schedule) incomplete.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal, get_args

from app.engine.costing import line_cost
from app.engine.money import EngineValidationError, Rupiah, div_round_half_up
from app.engine.prices import MissingPriceError, PriceResolver
from app.engine.units import REFERENCE_SIZE, Commodity, Household, Recipe

Meal = Literal["pagi", "siang", "malam"]

_MEAL_ORDER: dict[str, int] = {m: i for i, m in enumerate(get_args(Meal))}
_ISO_DATE = re.compile(r"\d{4}-\d{2}-\d{2}")


@dataclass(frozen=True)
class ScheduleSlotIn:
    """One planned meal.

    Attributes:
        date:      ISO calendar date "YYYY-MM-DD".
        meal:      "pagi", "siang" or "malam".
        recipe_id: Recipe identifier.
        portions:  Whole multiplier of the household's usual meal, >= 1.
    """

    date: str
    meal: Meal
    recipe_id: str
    portions: int


@dataclass(frozen=True)
class SlotLine:
    """One ingredient line of a costed slot (recipe order).

    Attributes:
        commodity_id:       Ingredient identifier.
        unit:               Base unit ("g", "ml", "pcs").
        qty_family_base:    Household quantity in base units for the slot's portions
                            (one rounding, display only).
        price_per_ref_unit: Rupiah per reference unit, None when no price exists.
        cost:               Rupiah for this line (one rounding), None when unpriced.
        source_tag:         Price provenance, None when unpriced.
        is_stale:           True when the price is a stale reference estimate.
    """

    commodity_id: str
    unit: str
    qty_family_base: int
    price_per_ref_unit: int | None
    cost: Rupiah | None
    source_tag: str | None
    is_stale: bool


@dataclass(frozen=True)
class SlotCost:
    """Costed slot. ``cost`` excludes lines whose price is missing.

    ``cost`` == sum of the priced ``lines`` costs, exactly.
    """

    date: str
    meal: Meal
    recipe_id: str
    portions: int
    cost: Rupiah
    complete: bool
    missing_commodity_ids: tuple[str, ...]
    lines: tuple[SlotLine, ...] = ()


@dataclass(frozen=True)
class ScheduleCost:
    """Costed schedule. ``total`` == sum(s.cost for s in slots)."""

    slots: tuple[SlotCost, ...]
    total: Rupiah
    complete: bool
    missing_commodity_ids: tuple[str, ...]


def _validate_date(value: str) -> None:
    if not isinstance(value, str) or not _ISO_DATE.fullmatch(value):
        raise EngineValidationError(f"cost_schedule: malformed date {value!r}")
    try:
        date.fromisoformat(value)
    except ValueError:
        raise EngineValidationError(f"cost_schedule: malformed date {value!r}") from None


def _validate_slots(
    slots: list[ScheduleSlotIn] | tuple[ScheduleSlotIn, ...],
    recipes: dict[str, Recipe],
    caller: str,
) -> None:
    seen: set[tuple[str, str]] = set()
    for s in slots:
        _validate_date(s.date)
        if s.meal not in _MEAL_ORDER:
            raise EngineValidationError(f"{caller}: invalid meal {s.meal!r}")
        if isinstance(s.portions, bool) or not isinstance(s.portions, int) or s.portions < 1:
            raise EngineValidationError(
                f"{caller}: portions must be an integer >= 1, got {s.portions!r}"
            )
        if s.recipe_id not in recipes:
            raise EngineValidationError(f"{caller}: recipe '{s.recipe_id}' not found")
        key = (s.date, s.meal)
        if key in seen:
            raise EngineValidationError(f"{caller}: duplicate slot {s.date} {s.meal}")
        seen.add(key)


def cost_schedule(
    slots: list[ScheduleSlotIn] | tuple[ScheduleSlotIn, ...],
    recipes: dict[str, Recipe],
    household: Household,
    commodities: dict[str, Commodity],
    resolver: PriceResolver,
) -> ScheduleCost:
    """Cost every slot of a schedule for a household.

    Args:
        slots:       Planned meals (any order; output is sorted by date, meal).
        recipes:     recipe_id -> Recipe (quantities in base units per adult portion).
        household:   adults, children and child_factor_permille (permille).
        commodities: commodity_id -> Commodity (base unit lookup).
        resolver:    PriceResolver; a MissingPriceError marks the line missing.

    Returns:
        ScheduleCost with slots sorted by (date, meal order).

    Raises:
        EngineValidationError: Unknown recipe or commodity, portions < 1, invalid
            meal, malformed date, or duplicate (date, meal). No partial result.
    """
    _validate_slots(slots, recipes, "cost_schedule")

    base_factor = household.adults * 1000 + household.children * household.child_factor_permille

    costed: list[SlotCost] = []
    for s in sorted(slots, key=lambda x: (x.date, _MEAL_ORDER[x.meal])):
        recipe = recipes[s.recipe_id]
        factor = base_factor * s.portions
        cost = 0
        missing: set[str] = set()
        slot_lines: list[SlotLine] = []
        for rl in recipe.lines:
            if rl.commodity_id not in commodities:
                raise EngineValidationError(
                    f"cost_schedule: commodity '{rl.commodity_id}' not found in catalogue"
                )
            unit = commodities[rl.commodity_id].base_unit
            qty_family = div_round_half_up(rl.qty_base * factor, 1000)
            try:
                resolved = resolver.resolve(rl.commodity_id)
            except MissingPriceError:
                missing.add(rl.commodity_id)
                slot_lines.append(
                    SlotLine(rl.commodity_id, unit, qty_family, None, None, None, False)
                )
                continue
            lc = line_cost(rl, commodities[rl.commodity_id], resolved, factor)
            cost += lc.cost
            slot_lines.append(
                SlotLine(
                    rl.commodity_id,
                    unit,
                    qty_family,
                    lc.price_per_ref_unit,
                    lc.cost,
                    lc.source_tag,
                    lc.is_stale,
                )
            )
        costed.append(
            SlotCost(
                date=s.date,
                meal=s.meal,
                recipe_id=s.recipe_id,
                portions=s.portions,
                cost=cost,
                complete=not missing,
                missing_commodity_ids=tuple(sorted(missing)),
                lines=tuple(slot_lines),
            )
        )

    all_missing = tuple(sorted({c for sc in costed for c in sc.missing_commodity_ids}))
    return ScheduleCost(
        slots=tuple(costed),
        total=sum(sc.cost for sc in costed),
        complete=not all_missing,
        missing_commodity_ids=all_missing,
    )


def schedule_delta(a: ScheduleCost, b: ScheduleCost) -> int:
    """Signed difference of totals, ``a.total - b.total`` (Rupiah, may be negative)."""
    return a.total - b.total


def sum_purchases(amounts: list[Rupiah] | tuple[Rupiah, ...]) -> Rupiah:
    """Actual spend: the sum of recorded purchase amounts (Rupiah each, non-negative).

    Raises:
        EngineValidationError: If any amount is negative, not an int, or a bool.
    """
    total = 0
    for a in amounts:
        if isinstance(a, bool) or not isinstance(a, int) or a < 0:
            raise EngineValidationError(
                f"sum_purchases: amount must be a non-negative int, got {a!r}"
            )
        total += a
    return total


def remaining_budget(budget: Rupiah, actual_spend: Rupiah) -> Rupiah:
    """Budget minus actual spend (both Rupiah, non-negative). May be negative.

    Raises:
        EngineValidationError: If budget or actual_spend is negative or not an int.
    """
    for name, v in (("budget", budget), ("actual_spend", actual_spend)):
        if isinstance(v, bool) or not isinstance(v, int) or v < 0:
            raise EngineValidationError(
                f"remaining_budget: {name} must be a non-negative int, got {v!r}"
            )
    return budget - actual_spend


# ---------------------------------------------------------------------------
# Needs list (week-by-week and merged across weeks)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class NeedsLine:
    """One commodity line of a needs list.

    Attributes:
        commodity_id:       Ingredient identifier.
        unit:               Base unit ("g", "ml", "pcs"). Lines never merge across units.
        total_qty_base:     Sum of recipe quantities (base units, one adult portion,
                            times slot portions).
        qty_family_base:    Household quantity in base units (one rounding).
        price_per_ref_unit: Rupiah per reference unit, or None when no price exists.
        cost:               Rupiah for ``qty_family_base`` (one rounding); None when unpriced.
        source_tag:         Price provenance, None when unpriced.
        is_stale:           True when the price is a stale reference estimate.
    """

    commodity_id: str
    unit: str
    total_qty_base: int
    qty_family_base: int
    price_per_ref_unit: int | None
    cost: Rupiah | None
    source_tag: str | None
    is_stale: bool


@dataclass(frozen=True)
class NeedsList:
    """Lines sorted by (commodity_id, unit). ``total`` sums priced line costs only."""

    lines: tuple[NeedsLine, ...]
    total: Rupiah
    complete: bool
    missing_commodity_ids: tuple[str, ...]


@dataclass(frozen=True)
class WeekNeeds:
    """Needs of one calendar week (Monday start, ISO date)."""

    week_start: str
    needs: NeedsList


@dataclass(frozen=True)
class ScheduleNeeds:
    """Needs per week plus the list merged across weeks.

    ``merged`` sums base quantities per (commodity, unit) over all weeks and prices
    each merged quantity once, so ``merged.total == sum(line.cost)``. Weekly totals
    may differ from the merged total by rounding.
    ``subtracted`` lists the owned lines removed from ``weeks`` and ``merged``
    (their merged quantity and cost); it is empty when ``owned`` is empty.
    """

    weeks: tuple[WeekNeeds, ...]
    merged: NeedsList
    subtracted: tuple[NeedsLine, ...]


def week_start_of(iso_date: str) -> str:
    """Monday of the ISO calendar week containing ``iso_date`` ("YYYY-MM-DD")."""
    _validate_date(iso_date)
    d = date.fromisoformat(iso_date)
    return (d - timedelta(days=d.weekday())).isoformat()


def _price_needs(
    qty_map: dict[tuple[str, str], int],
    household: Household,
    resolver: PriceResolver,
) -> NeedsList:
    factor = household.adults * 1000 + household.children * household.child_factor_permille
    lines: list[NeedsLine] = []
    missing: set[str] = set()
    for commodity_id, unit in sorted(qty_map):
        total_qty = qty_map[(commodity_id, unit)]
        family_qty = div_round_half_up(total_qty * factor, 1000)
        try:
            resolved = resolver.resolve(commodity_id)
        except MissingPriceError:
            missing.add(commodity_id)
            lines.append(
                NeedsLine(commodity_id, unit, total_qty, family_qty, None, None, None, False)
            )
            continue
        cost = div_round_half_up(resolved.price_per_ref_unit * family_qty, REFERENCE_SIZE[unit])
        lines.append(
            NeedsLine(
                commodity_id,
                unit,
                total_qty,
                family_qty,
                resolved.price_per_ref_unit,
                cost,
                resolved.source_tag,
                resolved.is_stale,
            )
        )
    return NeedsList(
        lines=tuple(lines),
        total=sum(ln.cost for ln in lines if ln.cost is not None),
        complete=not missing,
        missing_commodity_ids=tuple(sorted(missing)),
    )


def schedule_needs(
    slots: list[ScheduleSlotIn] | tuple[ScheduleSlotIn, ...],
    recipes: dict[str, Recipe],
    household: Household,
    commodities: dict[str, Commodity],
    resolver: PriceResolver,
    owned: frozenset[str] | set[str] | None = None,
) -> ScheduleNeeds:
    """Needs list of a schedule, per calendar week and merged across weeks.

    Args:
        slots:       Planned meals (validated like ``cost_schedule``).
        recipes:     recipe_id -> Recipe (base units per adult portion).
        household:   adults, children, child_factor_permille (permille).
        commodities: commodity_id -> Commodity (base unit lookup).
        resolver:    PriceResolver; unpriced commodities yield lines with cost None.
        owned:       Commodity ids the user already has. Removed from every list
                     only when given (non-empty); nothing is removed otherwise.

    Returns:
        ScheduleNeeds. Per list, quantities are summed per (commodity, unit) before
        pricing; each line gets one rounding, the total is the sum of lines.

    Raises:
        EngineValidationError: Invalid slots or a commodity missing from the catalogue.
    """
    _validate_slots(slots, recipes, "schedule_needs")
    per_week: dict[str, dict[tuple[str, str], int]] = {}
    merged: dict[tuple[str, str], int] = {}
    for s in slots:
        bucket = per_week.setdefault(week_start_of(s.date), {})
        for rl in recipes[s.recipe_id].lines:
            if rl.commodity_id not in commodities:
                raise EngineValidationError(
                    f"schedule_needs: commodity '{rl.commodity_id}' not found in catalogue"
                )
            key = (rl.commodity_id, commodities[rl.commodity_id].base_unit)
            qty = rl.qty_base * s.portions
            bucket[key] = bucket.get(key, 0) + qty
            merged[key] = merged.get(key, 0) + qty

    owned_ids = frozenset(owned or ())
    if owned_ids:
        per_week = {
            w: {k: v for k, v in m.items() if k[0] not in owned_ids} for w, m in per_week.items()
        }
    weeks = tuple(
        WeekNeeds(w, _price_needs(per_week[w], household, resolver)) for w in sorted(per_week)
    )
    kept = {k: v for k, v in merged.items() if k[0] not in owned_ids}
    removed = {k: v for k, v in merged.items() if k[0] in owned_ids}
    return ScheduleNeeds(
        weeks=weeks,
        merged=_price_needs(kept, household, resolver),
        subtracted=_price_needs(removed, household, resolver).lines,
    )
