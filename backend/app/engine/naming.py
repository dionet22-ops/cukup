"""naming.py — Context-aware dish display names.

No I/O, no framework imports, no floats. When a swap replaces a dish's main ingredient,
the dish name follows (e.g. "Ayam Goreng Bumbu Kuning" -> "Tempe Goreng Bumbu Kuning").
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import Literal

from app.engine.units import Commodity, Recipe, SwapRule

MAIN_SLOT = "{main}"


def display_name(
    recipe: Recipe,
    swaps: Iterable[SwapRule],
    lang: Literal["id", "en"],
    commodities: Mapping[str, Commodity],
) -> str:
    """Return the dish name after applying swaps.

    Args:
        recipe:      Recipe with optional main_commodity_id and name patterns.
        swaps:       Accepted swap rules (only from_commodity / to_commodity are read).
                     The first rule whose from_commodity is the recipe's main commodity wins.
        lang:        "id" or "en".
        commodities: Commodity catalogue (id -> Commodity) used for dish labels.

    Returns:
        The pattern filled with the new main commodity's label, or the original name when
        no swap touches the main ingredient, the recipe has no pattern/main commodity, or
        the replacement has no label.
    """
    original = recipe.name_en if lang == "en" else recipe.name_id
    pattern = recipe.name_pattern_en if lang == "en" else recipe.name_pattern_id
    if not recipe.main_commodity_id or MAIN_SLOT not in pattern:
        return original
    for rule in swaps:
        if rule.from_commodity != recipe.main_commodity_id:
            continue
        target = commodities.get(rule.to_commodity)
        if target is None:
            return original
        label = target.dish_label_en if lang == "en" else target.dish_label_id
        if not label:
            return original
        return pattern.replace(MAIN_SLOT, label)
    return original
