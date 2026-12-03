"""Unit tests for engine.naming.display_name and the seeded name data (R1.1-R1.5)."""

from __future__ import annotations

from app.db.seed import load_catalog
from app.engine.naming import display_name


def _rule(catalog, rule_id: str):
    return next(r for r in catalog.swap_rules if r.id == rule_id)


def test_chicken_to_tempe_renames_dish() -> None:
    cat = load_catalog()
    recipe = cat.recipes["ayam_goreng_bumbu_kuning"]
    swaps = [_rule(cat, "swap_ayam_to_tempe_plant")]
    assert display_name(recipe, swaps, "id", cat.commodities) == "Tempe Goreng Bumbu Kuning"
    assert display_name(recipe, swaps, "en", cat.commodities) == "Turmeric Fried Tempeh"


def test_beef_to_chicken_renames_semur() -> None:
    cat = load_catalog()
    recipe = cat.recipes["semur_daging"]
    swaps = [_rule(cat, "swap_sapi_to_ayam")]
    assert display_name(recipe, swaps, "id", cat.commodities) == "Semur Ayam"


def test_no_swap_keeps_original() -> None:
    cat = load_catalog()
    recipe = cat.recipes["ayam_goreng_bumbu_kuning"]
    assert display_name(recipe, [], "id", cat.commodities) == recipe.name_id
    assert display_name(recipe, [], "en", cat.commodities) == recipe.name_en


def test_swap_not_touching_main_keeps_original() -> None:
    cat = load_catalog()
    recipe = cat.recipes["telur_balado"]
    swaps = [_rule(cat, "swap_cabai_keriting_to_besar")]
    assert display_name(recipe, swaps, "id", cat.commodities) == recipe.name_id


def test_recipe_without_pattern_keeps_original() -> None:
    cat = load_catalog()
    recipe = cat.recipes["sayur_asam"]
    assert recipe.main_commodity_id is None
    swaps = [_rule(cat, "swap_ayam_to_tempe_plant")]
    assert display_name(recipe, swaps, "id", cat.commodities) == recipe.name_id


def test_same_label_swap_keeps_name_text() -> None:
    cat = load_catalog()
    recipe = cat.recipes["semur_daging"]
    swaps = [_rule(cat, "swap_sapi1_to_sapi2")]
    assert display_name(recipe, swaps, "id", cat.commodities) == "Semur Daging"


def test_seed_patterns_have_one_main_slot_and_labels_exist() -> None:
    cat = load_catalog()
    for recipe in cat.recipes.values():
        if recipe.main_commodity_id is None:
            continue
        assert recipe.main_commodity_id in cat.commodities
        assert recipe.name_pattern_id.count("{main}") == 1
        assert recipe.name_pattern_en.count("{main}") == 1
        main = cat.commodities[recipe.main_commodity_id]
        assert main.dish_label_id and main.dish_label_en
        # Pattern filled with the original main label reproduces the original name (id).
        assert recipe.name_pattern_id.replace("{main}", main.dish_label_id) == recipe.name_id
