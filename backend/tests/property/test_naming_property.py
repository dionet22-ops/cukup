"""Hypothesis properties for engine.naming.display_name (R1.3-R1.5)."""

from __future__ import annotations

from hypothesis import given
from hypothesis import strategies as st

from app.engine.naming import display_name
from app.engine.units import Commodity, Recipe, SwapRule

_IDS = ["a", "b", "c", "d", "e"]
_LABEL = st.text(alphabet="ABCDEFGHIJKLMNOP", min_size=1, max_size=8)
_LANG = st.sampled_from(["id", "en"])


@st.composite
def _world(draw):
    labels = {
        cid: (draw(_LABEL), draw(_LABEL)) for cid in _IDS
    }
    commodities = {
        cid: Commodity(cid, cid, cid, "g", "x", dish_label_id=li, dish_label_en=le)
        for cid, (li, le) in labels.items()
    }
    main = draw(st.sampled_from(_IDS))
    recipe = Recipe(
        id="r",
        name_id="Nama Asli",
        name_en="Original Name",
        main_commodity_id=main,
        name_pattern_id="Pre {main} Post",
        name_pattern_en="Pre {main} Post",
    )
    swaps = [
        SwapRule(f"s{i}", draw(st.sampled_from(_IDS)), draw(st.sampled_from(_IDS)), 1000)
        for i in range(draw(st.integers(0, 4)))
    ]
    return recipe, swaps, commodities


@given(_world(), _LANG)
def test_deterministic(world, lang) -> None:
    recipe, swaps, commodities = world
    assert display_name(recipe, swaps, lang, commodities) == display_name(
        recipe, list(swaps), lang, commodities
    )


@given(_world(), _LANG)
def test_unchanged_when_main_not_swapped(world, lang) -> None:
    recipe, swaps, commodities = world
    others = [s for s in swaps if s.from_commodity != recipe.main_commodity_id]
    original = recipe.name_en if lang == "en" else recipe.name_id
    assert display_name(recipe, others, lang, commodities) == original


@given(_world(), _LANG)
def test_contains_new_main_label_when_swapped(world, lang) -> None:
    recipe, swaps, commodities = world
    touching = [s for s in swaps if s.from_commodity == recipe.main_commodity_id]
    if not touching:
        return
    new_main = commodities[touching[0].to_commodity]
    label = new_main.dish_label_en if lang == "en" else new_main.dish_label_id
    result = display_name(recipe, swaps, lang, commodities)
    assert label in result
    assert "{main}" not in result
    assert result == f"Pre {label} Post"


@given(_LANG, st.sampled_from(_IDS))
def test_no_pattern_never_changes_name(lang, to) -> None:
    commodities = {to: Commodity(to, to, to, "g", "x", dish_label_id="Z", dish_label_en="Z")}
    recipe = Recipe(id="r", name_id="Nama", name_en="Name")
    swaps = [SwapRule("s", "a", to, 1000)]
    expected = recipe.name_en if lang == "en" else recipe.name_id
    assert display_name(recipe, swaps, lang, commodities) == expected
