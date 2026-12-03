"""swaps.py — Ingredient swap evaluation.

No I/O, no framework imports, no floats.

A swap rule replaces one commodity with another at a given quantity ratio.
Only swaps with savings > 0 are returned.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.engine.costing import recipe_cost
from app.engine.money import EngineValidationError, Rupiah, div_round_half_up
from app.engine.prices import MissingPriceError, PriceResolver
from app.engine.units import Commodity, Household, Recipe, RecipeLine, SwapRule


@dataclass(frozen=True)
class SwapResult:
    """Result of evaluating one swap rule against one recipe.

    Attributes:
        rule_id:        The SwapRule.id that was applied.
        recipe_id:      The recipe that was modified.
        from_commodity: Commodity replaced.
        to_commodity:   Commodity substituted in.
        cost_before:    Original RecipeCost.total (Rupiah).
        cost_after:     Modified RecipeCost.total (Rupiah).
        savings:        cost_before - cost_after (always > 0 when returned).
        flavor_note_id: From the rule (Bahasa Indonesia).
        flavor_note_en: From the rule (English).
    """

    rule_id: str
    recipe_id: str
    from_commodity: str
    to_commodity: str
    cost_before: Rupiah
    cost_after: Rupiah
    savings: int  # always > 0 when surfaced
    flavor_note_id: str
    flavor_note_en: str


def evaluate(
    recipe: Recipe,
    rule: SwapRule,
    household: Household,
    commodities: dict[str, Commodity],
    resolver: PriceResolver,
) -> SwapResult | None:
    """Evaluate one swap rule against one recipe.

    Args:
        recipe:      Recipe to evaluate.
        rule:        SwapRule to apply.
        household:   Household for portion scaling.
        commodities: Commodity catalogue (must include both from and to commodities
                     for the swap to be applicable).
        resolver:    PriceResolver with prices for both commodities.

    Returns:
        SwapResult if the rule applies to this recipe AND savings > 0.
        None if the rule does not apply, the from_commodity is not in the recipe,
        the to_commodity is not in the catalogue/resolver, or savings <= 0.

    Rule applies when:
        1. rule.from_commodity appears in at least one recipe line.
        2. rule.applies_to_tags is empty OR the recipe has at least one matching tag.
        3. rule.to_commodity exists in commodities and resolver.
    """
    # Check 1: from_commodity appears in at least one line
    from_lines = [rl for rl in recipe.lines if rl.commodity_id == rule.from_commodity]
    if not from_lines:
        return None

    # Check 2: tag filter
    if rule.applies_to_tags:
        recipe_tags = set(recipe.tags)
        if not recipe_tags.intersection(rule.applies_to_tags):
            return None

    # Check 3: to_commodity exists in catalogue
    if rule.to_commodity not in commodities:
        return None

    # Compute cost_before
    cost_before = recipe_cost(recipe, household, commodities, resolver).total

    # Build modified recipe: replace every from_commodity line with to_commodity line
    new_lines = []
    for rl in recipe.lines:
        if rl.commodity_id == rule.from_commodity:
            new_qty = div_round_half_up(rl.qty_base * rule.ratio_permille, 1000)
            new_lines.append(RecipeLine(commodity_id=rule.to_commodity, qty_base=new_qty))
        else:
            new_lines.append(rl)

    modified_recipe = Recipe(
        id=recipe.id,
        name_id=recipe.name_id,
        name_en=recipe.name_en,
        servings_ref=recipe.servings_ref,
        tags=recipe.tags,
        protein_tag=recipe.protein_tag,
        lines=tuple(new_lines),
        main_commodity_id=recipe.main_commodity_id,
        name_pattern_id=recipe.name_pattern_id,
        name_pattern_en=recipe.name_pattern_en,
    )

    # Build modified_commodities ensuring to_commodity is present
    modified_commodities = {**commodities}

    # Compute cost_after; return None if resolver cannot price the to_commodity
    try:
        cost_after = recipe_cost(modified_recipe, household, modified_commodities, resolver).total
    except MissingPriceError:
        return None

    savings = cost_before - cost_after
    if savings <= 0:
        return None

    return SwapResult(
        rule_id=rule.id,
        recipe_id=recipe.id,
        from_commodity=rule.from_commodity,
        to_commodity=rule.to_commodity,
        cost_before=cost_before,
        cost_after=cost_after,
        savings=savings,
        flavor_note_id=rule.flavor_note_id,
        flavor_note_en=rule.flavor_note_en,
    )


def monthly_impact(savings_per_meal: Rupiah, occurrences: int) -> Rupiah:
    """Monthly savings of a swap: savings per family meal times meals in the plan.

    Args:
        savings_per_meal: Rupiah saved per family meal (non-negative int).
        occurrences:      Number of slots using the dish in the month plan (non-negative int).

    Returns:
        savings_per_meal * occurrences, in Rupiah.

    Raises:
        EngineValidationError: Negative or non-int arguments.
    """
    for name, value in (("savings_per_meal", savings_per_meal), ("occurrences", occurrences)):
        if isinstance(value, bool) or not isinstance(value, int):
            raise EngineValidationError(f"monthly_impact: {name} must be an int, got {value!r}")
        if value < 0:
            raise EngineValidationError(f"monthly_impact: {name} must be non-negative, got {value}")
    return savings_per_meal * occurrences


def evaluate_all(
    recipe: Recipe,
    rules: list[SwapRule],
    household: Household,
    commodities: dict[str, Commodity],
    resolver: PriceResolver,
) -> list[SwapResult]:
    """Evaluate all rules against a recipe, returning only positive-saving results.

    Returns list of SwapResult with savings > 0, in order of evaluation (not sorted here;
    callers sort as needed).
    """
    results: list[SwapResult] = []
    for rule in rules:
        result = evaluate(recipe, rule, household, commodities, resolver)
        if result is not None:
            results.append(result)
    return results
