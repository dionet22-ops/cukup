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
from app.engine.units import REFERENCE_SIZE, Commodity, Household, Recipe, SwapRule

# ---------------------------------------------------------------------------
# Output dataclasses
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class ShoppingLine:
    """One line in the shopping list.

    Attributes:
        commodity_id:       Ingredient identifier.
        total_qty_base:     Total base-unit quantity for the week, one adult portion.
        qty_family_base:    Portion-scaled family quantity in base units
                            (total_qty_base * portion_factor_permille / 1000, rounded).
        price_per_ref_unit: Resolved price (Rupiah per reference unit).
        cost:               Rupiah cost for this line, computed from qty_family_base
                            with one rounding.
        source_tag:         Price provenance.
        is_stale:           True if price is from a stale reference estimate.
    """

    commodity_id: str
    total_qty_base: int
    qty_family_base: int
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
    *,
    swap_rules: dict[str, SwapRule] | None = None,
    accepted_swap_ids: frozenset[str] | set[str] | None = None,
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
        swap_rules:   Keyword-only. Dict of SwapRule.id -> SwapRule. When None, no
                      swaps are applied (backward compatible).
        accepted_swap_ids: Keyword-only. Planner action ids
                      ("swap:<recipe_id>:<rule_id>") to apply. None applies every
                      swap recorded on the slots (slot.swap_rule_id); an empty set
                      applies none. Only used when swap_rules is given.

    A swapped slot replaces each from_commodity line with to_commodity, quantity
    div_round_half_up(qty * ratio_permille, 1000) (same as swaps.evaluate), so the
    replaced commodity's quantity for that slot is omitted.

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
        rule: SwapRule | None = None
        if swap_rules is not None and slot.swap_rule_id is not None:
            action_id = f"swap:{slot.recipe_id}:{slot.swap_rule_id}"
            if accepted_swap_ids is None or action_id in accepted_swap_ids:
                if slot.swap_rule_id not in swap_rules:
                    raise EngineValidationError(
                        f"shopping_list: swap rule '{slot.swap_rule_id}' "
                        f"(slot {slot.slot_index}) not found"
                    )
                rule = swap_rules[slot.swap_rule_id]
                if rule.to_commodity not in commodities:
                    raise EngineValidationError(
                        f"shopping_list: swap target commodity '{rule.to_commodity}' "
                        f"of rule '{rule.id}' not found in catalogue"
                    )
        for rl in recipe.lines:
            if rule is not None and rl.commodity_id == rule.from_commodity:
                cid = rule.to_commodity
                qty = div_round_half_up(rl.qty_base * rule.ratio_permille, 1000)
            else:
                cid = rl.commodity_id
                qty = rl.qty_base
            qty_map[cid] = qty_map.get(cid, 0) + qty

    # Staple quantities scaled by days_in_week
    for staple in staples:
        qty_map[staple.commodity_id] = (
            qty_map.get(staple.commodity_id, 0) + staple.qty_base_per_portion_per_day * days_in_week
        )

    # Step 3: compute portion factor once
    portion_factor_permille = (
        household.adults * 1000 + household.children * household.child_factor_permille
    )
    if portion_factor_permille < 0:
        raise EngineValidationError(
            f"shopping_list: portion_factor_permille must be non-negative, "
            f"got {portion_factor_permille}"
        )

    # Step 4: cost each commodity line
    lines: list[ShoppingLine] = []
    for commodity_id in sorted(qty_map.keys()):
        total_qty = qty_map[commodity_id]

        if total_qty < 0:
            raise EngineValidationError(
                f"shopping_list: total_qty_base must be non-negative for "
                f"'{commodity_id}', got {total_qty}"
            )

        if commodity_id not in commodities:
            raise EngineValidationError(
                f"shopping_list: commodity '{commodity_id}' not found in catalogue"
            )
        commodity = commodities[commodity_id]

        resolved = resolver.resolve(commodity_id)  # may raise MissingPriceError

        ref_size = REFERENCE_SIZE[commodity.base_unit]
        qty_family_base = div_round_half_up(total_qty * portion_factor_permille, 1000)
        cost = div_round_half_up(
            resolved.price_per_ref_unit * qty_family_base,
            ref_size,
        )

        lines.append(
            ShoppingLine(
                commodity_id=commodity_id,
                total_qty_base=total_qty,
                qty_family_base=qty_family_base,
                price_per_ref_unit=resolved.price_per_ref_unit,
                cost=cost,
                source_tag=resolved.source_tag,
                is_stale=resolved.is_stale,
            )
        )

    lines_tuple = tuple(lines)
    total = sum(sl.cost for sl in lines_tuple)

    return ShoppingList(lines=lines_tuple, total=total)
