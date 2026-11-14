"""costing.py — Recipe costing with household portion scaling.

No I/O, no framework imports, no floats. All money is integer Rupiah.

Algorithm:
    portion_factor_permille = adults * 1000 + children * child_factor_permille
    line_cost = div_round_half_up(
        price_per_ref_unit * qty_base * portion_factor_permille,
        REFERENCE_SIZE[base_unit] * 1000
    )
    recipe_cost = Σ line_cost   # sum of rounded per-line costs
"""

from __future__ import annotations

from dataclasses import dataclass

from app.engine.money import EngineValidationError, Rupiah, div_round_half_up
from app.engine.prices import MissingPriceError, PriceResolver, ResolvedPrice
from app.engine.units import REFERENCE_SIZE, Commodity, Household, Recipe, RecipeLine


@dataclass(frozen=True)
class LineCost:
    """Cost for one recipe line after portion scaling.

    Attributes:
        commodity_id:       Matches the RecipeLine commodity_id.
        qty_base:           Base-unit quantity from the RecipeLine (per 1 adult portion).
        price_per_ref_unit: Resolved price in Rupiah per reference unit.
        cost:               Rupiah cost for this line (portion-scaled).
        source_tag:         Price provenance ("snapshot", "reference", "user_override").
        is_stale:           True if the price came from a stale reference estimate.
    """

    commodity_id: str
    qty_base: int
    price_per_ref_unit: int
    cost: Rupiah
    source_tag: str
    is_stale: bool


@dataclass(frozen=True)
class RecipeCost:
    """Full cost of a recipe for a household.

    Attributes:
        recipe_id:               Matches Recipe.id.
        portion_factor_permille: adults*1000 + children*child_factor_permille.
        lines:                   Tuple of LineCost, one per RecipeLine.
        total:                   Sum of all line costs (equals sum(l.cost for l in lines)).
    """

    recipe_id: str
    portion_factor_permille: int
    lines: tuple[LineCost, ...]
    total: Rupiah  # must equal sum(l.cost for l in lines)


def line_cost(
    recipe_line: RecipeLine,
    commodity: Commodity,
    resolved_price: ResolvedPrice,
    portion_factor_permille: int,
) -> LineCost:
    """Compute the cost of one recipe line after household portion scaling.

    Args:
        recipe_line:             The RecipeLine with commodity_id and qty_base
                                 (base units, per 1 adult portion).
        commodity:               The Commodity (provides base_unit for REFERENCE_SIZE lookup).
        resolved_price:          ResolvedPrice for this commodity (price_per_ref_unit in Rupiah).
        portion_factor_permille: Household scaling factor in permille
                                 (adults*1000 + children*child_factor_permille).

    Returns:
        LineCost with:
            cost = div_round_half_up(
                price_per_ref_unit * qty_base * portion_factor_permille,
                REFERENCE_SIZE[base_unit] * 1000
            )

    Raises:
        EngineValidationError: If portion_factor_permille <= 0.
    """
    if portion_factor_permille <= 0:
        raise EngineValidationError(
            f"line_cost: portion_factor_permille must be positive, "
            f"got {portion_factor_permille}"
        )

    ref_size = REFERENCE_SIZE[commodity.base_unit]
    numerator = resolved_price.price_per_ref_unit * recipe_line.qty_base * portion_factor_permille
    denominator = ref_size * 1000

    cost = div_round_half_up(numerator, denominator)

    return LineCost(
        commodity_id=recipe_line.commodity_id,
        qty_base=recipe_line.qty_base,
        price_per_ref_unit=resolved_price.price_per_ref_unit,
        cost=cost,
        source_tag=resolved_price.source_tag,
        is_stale=resolved_price.is_stale,
    )


def recipe_cost(
    recipe: Recipe,
    household: Household,
    commodities: dict[str, Commodity],
    resolver: PriceResolver,
) -> RecipeCost:
    """Compute the total cost of a recipe for a household.

    Args:
        recipe:      The Recipe with its lines (quantities per 1 adult portion).
        household:   Provides adults, children, child_factor_permille for portion_factor.
        commodities: Dict mapping commodity_id -> Commodity (for base_unit lookup).
        resolver:    PriceResolver to fetch prices for each ingredient.

    Returns:
        RecipeCost where total == sum(l.cost for l in lines) exactly.

    Raises:
        EngineValidationError: If a commodity_id is not in commodities.
        MissingPriceError:     If a price cannot be resolved for any ingredient.
    """
    portion_factor_permille = (
        household.adults * 1000 + household.children * household.child_factor_permille
    )

    computed_lines: list[LineCost] = []
    for rl in recipe.lines:
        if rl.commodity_id not in commodities:
            raise EngineValidationError(
                f"recipe_cost: commodity '{rl.commodity_id}' not found in commodity catalogue"
            )
        commodity = commodities[rl.commodity_id]
        resolved = resolver.resolve(rl.commodity_id)  # may raise MissingPriceError
        lc = line_cost(rl, commodity, resolved, portion_factor_permille)
        computed_lines.append(lc)

    lines_tuple = tuple(computed_lines)
    total = sum(lc.cost for lc in lines_tuple)

    return RecipeCost(
        recipe_id=recipe.id,
        portion_factor_permille=portion_factor_permille,
        lines=lines_tuple,
        total=total,
    )
