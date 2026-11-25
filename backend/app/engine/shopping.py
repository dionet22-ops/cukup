"""shopping.py — Weekly shopping list aggregation.

No I/O, no framework imports, no floats.

Aggregates quantities per commodity across a week of slots and daily staples,
then costs each aggregate line in one div_round_half_up call.
Total reconciles exactly with sum of line costs.

Algorithm (Req 11):
    1. Collect all recipe lines from the slot list plus daily staple quantities.
    2. Group by commodity_id, summing qty_base values (sum BEFORE costing, Req 11.5).
    3. For each commodity compute:
           portion_factor_permille = adults * 1000 + children * child_factor_permille
           line_cost = div_round_half_up(
               price_per_ref_unit * total_qty * portion_factor_permille,
               REFERENCE_SIZE[unit] * 1000
           )
    4. shopping_total = Σ line_cost (sum of rounded lines; reconciles exactly).
"""

from __future__ import annotations

from dataclasses import dataclass

from app.engine.money import EngineValidationError, Rupiah, div_round_half_up
from app.engine.planner import SlotAssignment, StapleSetting
from app.engine.prices import PriceResolver
from app.engine.units import REFERENCE_SIZE, Commodity, Household, Recipe


# ---------------------------------------------------------------------------
# Output dataclasses
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class ShoppingLine:
    """One line in the shopping list.

    Attributes:
        commodity_id:       Ingredient identifier.
        total_qty_base:     Total base-unit quantity needed for the week.
        price_per_ref_unit: Resolved price (Rupiah per reference unit).
        cost:               Rupiah cost for this line (portion-scaled, one rounding).
        source_tag:         Price provenance.
        is_stale:           True if price is from a stale reference estimate.
    """

    commodity_id: str
    total_qty_base: int
    price_per_ref_unit: int
    cost: Rupiah
    source_tag: str
    is_stale: bool


@dataclass(frozen=True)
class ShoppingList:
    """Aggregated weekly shopping list.

    Attributes:
        lines:  One ShoppingLine per commodity, sorted by commodity_id ascending.
        total:  Sum of all line costs (== sum(l.cost for l in lines)).
    """

    lines: tuple[ShoppingLine, ...]
    total: Rupiah  # must equal sum(l.cost for l in lines)


# ---------------------------------------------------------------------------
# Public function
# ---------------------------------------------------------------------------


def shopping_list(
    week_slots: list[SlotAssignment],
    recipes: dict[str, Recipe],
    staples: tuple[StapleSetting, ...],
    days_in_week: int,
    household: Household,
    commodities: dict[str, Commodity],
    resolver: PriceResolver,
) -> ShoppingList:
    """Compute the shopping list for a week.

    Aggregates ingredient quantities across all week slots and daily staples,
    then costs each commodity line with one div_round_half_up call per line.

    Args:
        week_slots:   SlotAssignments for the week (any number of slots).
                      Each slot references a recipe_id.
        recipes:      Dict of recipe_id -> Recipe (to look up lines).
                      Quantities are in base units per 1 adult portion.
        staples:      Daily staple settings.
                      qty_base_per_portion_per_day is in the commodity's base unit,
                      per 1 adult portion, per day.
        days_in_week: Number of days covered (typically 7); used for staple qty scaling.
        household:    For portion_factor_permille
                      (adults * 1000 + children * child_factor_permille).
        commodities:  Commodity catalogue (dict of commodity_id -> Commodity).
        resolver:     PriceResolver; raises MissingPriceError for unknown prices.

    Returns:
        ShoppingList with:
            - lines sorted ascending by commodity_id
            - total == sum(l.cost for l in lines) exactly

    Raises:
        MissingPriceError:    If any commodity has no price.
        EngineValidationError: If a commodity_id in a recipe line is not in
                               the commodity catalogue.
    """
    if days_in_week <= 0:
        raise EngineValidationError(
            f"shopping_list: days_in_week must be positive, got {days_in_week}"
        )

    # Step 1 & 2: accumulate total qty per commodity (sum BEFORE costing).
    qty_map: dict[str, int] = {}

    # Recipe lines from slots
    for slot in week_slots:
        if slot.recipe_id not in recipes:
            raise EngineValidationError(
                f"shopping_list: recipe '{slot.recipe_id}' (slot {slot.slot_index}) not found"
            )
        recipe = recipes[slot.recipe_id]
        for rl in recipe.lines:
            qty_map[rl.commodity_id] = qty_map.get(rl.commodity_id, 0) + rl.qty_base

    # Staple quantities scaled by days_in_week
    for staple in staples:
        qty_map[staple.commodity_id] = (
            qty_map.get(staple.commodity_id, 0)
            + staple.qty_base_per_portion_per_day * days_in_week
        )

    # Step 3: compute portion factor once
    portion_factor_permille = (
        household.adults * 1000
        + household.children * household.child_factor_permille
    )

    # Step 4: cost each commodity line
    lines: list[ShoppingLine] = []
    for commodity_id in sorted(qty_map.keys()):
        total_qty = qty_map[commodity_id]

        if commodity_id not in commodities:
            raise EngineValidationError(
                f"shopping_list: commodity '{commodity_id}' not found in catalogue"
            )
        commodity = commodities[commodity_id]

        resolved = resolver.resolve(commodity_id)  # may raise MissingPriceError

        ref_size = REFERENCE_SIZE[commodity.base_unit]
        cost = div_round_half_up(
            resolved.price_per_ref_unit * total_qty * portion_factor_permille,
            ref_size * 1000,
        )

        lines.append(
            ShoppingLine(
                commodity_id=commodity_id,
                total_qty_base=total_qty,
                price_per_ref_unit=resolved.price_per_ref_unit,
                cost=cost,
                source_tag=resolved.source_tag,
                is_stale=resolved.is_stale,
            )
        )

    lines_tuple = tuple(lines)
    total = sum(sl.cost for sl in lines_tuple)

    return ShoppingList(lines=lines_tuple, total=total)
