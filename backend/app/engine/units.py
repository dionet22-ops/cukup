"""units.py — Domain types and reference sizes for the Cukup engine.

No I/O, no framework imports. All quantities are non-negative integers in base
units (grams, millilitres, or pieces). Prices are per reference unit as defined
by REFERENCE_SIZE.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from app.engine.money import EngineValidationError

# ---------------------------------------------------------------------------
# Reference sizes
# ---------------------------------------------------------------------------

# Maps base unit → reference unit size used for per-unit pricing.
# Price for "g" commodities is stored per 1000 g (1 kg).
# Price for "ml" commodities is stored per 1000 ml (1 litre).
# Price for "pcs" commodities is stored per 1 piece.
REFERENCE_SIZE: dict[str, int] = {
    "g": 1000,
    "ml": 1000,
    "pcs": 1,
}

# ---------------------------------------------------------------------------
# Domain dataclasses (all frozen so they are hashable and immutable)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class Commodity:
    """A raw ingredient or household item tracked by the engine."""

    id: str
    name_id: str  # Bahasa Indonesia name
    name_en: str  # English name
    base_unit: Literal["g", "ml", "pcs"]
    category: str
    dish_label_id: str = ""  # short label used when this is a dish's main ingredient
    dish_label_en: str = ""


@dataclass(frozen=True)
class RecipeLine:
    """One ingredient line in a recipe: how many base units per 1 adult portion."""

    commodity_id: str
    qty_base: int  # non-negative integer in the commodity's base unit

    def __post_init__(self) -> None:
        if self.qty_base < 0:
            raise EngineValidationError(
                f"RecipeLine: qty_base must be non-negative, got {self.qty_base} "
                f"for commodity_id='{self.commodity_id}'"
            )


@dataclass(frozen=True)
class Recipe:
    """A named dish composed of RecipeLines."""

    id: str
    name_id: str
    name_en: str
    servings_ref: int = 1
    tags: tuple[str, ...] = ()
    protein_tag: Literal["animal", "plant", "none"] = "none"
    lines: tuple[RecipeLine, ...] = ()
    main_commodity_id: str | None = None  # ingredient the dish is named after
    name_pattern_id: str = ""  # contains exactly one "{main}" when main_commodity_id is set
    name_pattern_en: str = ""


@dataclass(frozen=True)
class SwapRule:
    """A substitution rule that replaces one commodity with another."""

    id: str
    from_commodity: str
    to_commodity: str
    ratio_permille: int  # how many base units of to_commodity per 1000 base units of from_commodity
    applies_to_tags: tuple[str, ...] = ()
    flavor_note_id: str = ""  # Bahasa Indonesia flavour note
    flavor_note_en: str = ""  # English flavour note


@dataclass(frozen=True)
class Household:
    """A household configuration used to scale recipe portions."""

    id: str
    adults: int
    children: int
    child_factor_permille: int = 500  # children count as this fraction of an adult portion
    province: str = ""


# ---------------------------------------------------------------------------
# Validation
# ---------------------------------------------------------------------------


def validate_recipe(recipe: Recipe, commodities: dict[str, Commodity]) -> None:
    """Validate that every commodity referenced in the recipe exists in the catalogue.

    Args:
        recipe:      The recipe to validate.
        commodities: Mapping of commodity id → Commodity (the catalogue).

    Raises:
        EngineValidationError: If a commodity_id referenced by any RecipeLine is
            not present in ``commodities``.
    """
    for line in recipe.lines:
        if line.commodity_id not in commodities:
            raise EngineValidationError(
                f"Recipe '{recipe.id}': commodity '{line.commodity_id}' "
                "not found in commodity catalogue"
            )
