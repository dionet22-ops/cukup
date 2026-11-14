"""Unit tests for engine/units.py."""

import dataclasses

import pytest

from app.engine.money import EngineValidationError
from app.engine.units import (
    REFERENCE_SIZE,
    Commodity,
    Household,
    Recipe,
    RecipeLine,
    SwapRule,
    validate_recipe,
)


class TestReferenceSize:
    def test_g_is_1000(self):
        assert REFERENCE_SIZE["g"] == 1000

    def test_ml_is_1000(self):
        assert REFERENCE_SIZE["ml"] == 1000

    def test_pcs_is_1(self):
        assert REFERENCE_SIZE["pcs"] == 1

    def test_contains_exactly_three_keys(self):
        assert set(REFERENCE_SIZE.keys()) == {"g", "ml", "pcs"}


class TestCommodity:
    def _make(self, **overrides):
        defaults = dict(
            id="bawang-merah",
            name_id="Bawang Merah",
            name_en="Shallot",
            base_unit="g",
            category="vegetable",
        )
        defaults.update(overrides)
        return Commodity(**defaults)

    def test_construction_valid(self):
        c = self._make()
        assert c.id == "bawang-merah"
        assert c.name_id == "Bawang Merah"
        assert c.name_en == "Shallot"
        assert c.base_unit == "g"
        assert c.category == "vegetable"

    def test_ml_unit(self):
        c = self._make(id="minyak-goreng", base_unit="ml", category="oil")
        assert c.base_unit == "ml"

    def test_pcs_unit(self):
        c = self._make(id="telur", base_unit="pcs", category="protein")
        assert c.base_unit == "pcs"

    def test_is_frozen(self):
        c = self._make()
        with pytest.raises((dataclasses.FrozenInstanceError, TypeError)):
            c.id = "other"  # type: ignore[misc]


class TestRecipeLine:
    def test_construction_valid(self):
        line = RecipeLine(commodity_id="bawang-merah", qty_base=30)
        assert line.commodity_id == "bawang-merah"
        assert line.qty_base == 30

    def test_zero_qty_is_valid(self):
        line = RecipeLine(commodity_id="garam", qty_base=0)
        assert line.qty_base == 0

    def test_negative_qty_raises(self):
        with pytest.raises(EngineValidationError, match="qty_base"):
            RecipeLine(commodity_id="bawang-merah", qty_base=-1)

    def test_negative_qty_message_contains_commodity_id(self):
        with pytest.raises(EngineValidationError, match="bawang-merah"):
            RecipeLine(commodity_id="bawang-merah", qty_base=-5)

    def test_is_frozen(self):
        line = RecipeLine(commodity_id="cabai", qty_base=10)
        with pytest.raises((dataclasses.FrozenInstanceError, TypeError)):
            line.qty_base = 99  # type: ignore[misc]


class TestRecipe:
    def _make_line(self):
        return RecipeLine(commodity_id="tomat", qty_base=100)

    def test_construction_minimal(self):
        r = Recipe(id="sayur-asam", name_id="Sayur Asam", name_en="Sour Vegetable Soup")
        assert r.id == "sayur-asam"
        assert r.servings_ref == 1
        assert r.tags == ()
        assert r.protein_tag == "none"
        assert r.lines == ()

    def test_construction_full(self):
        line = self._make_line()
        r = Recipe(
            id="sayur-asam",
            name_id="Sayur Asam",
            name_en="Sour Vegetable Soup",
            servings_ref=4,
            tags=("soup", "vegetarian"),
            protein_tag="plant",
            lines=(line,),
        )
        assert r.servings_ref == 4
        assert r.tags == ("soup", "vegetarian")
        assert r.protein_tag == "plant"
        assert len(r.lines) == 1

    def test_is_frozen(self):
        r = Recipe(id="lodeh", name_id="Lodeh", name_en="Vegetable Coconut Soup")
        with pytest.raises((dataclasses.FrozenInstanceError, TypeError)):
            r.id = "other"  # type: ignore[misc]


class TestSwapRule:
    def test_construction_minimal(self):
        s = SwapRule(
            id="swap-cabai-rawit-keriting",
            from_commodity="cabai-rawit",
            to_commodity="cabai-keriting",
            ratio_permille=1000,
        )
        assert s.id == "swap-cabai-rawit-keriting"
        assert s.ratio_permille == 1000
        assert s.applies_to_tags == ()
        assert s.flavor_note_id == ""
        assert s.flavor_note_en == ""

    def test_construction_full(self):
        s = SwapRule(
            id="swap-daging-tahu",
            from_commodity="daging-sapi",
            to_commodity="tahu",
            ratio_permille=1500,
            applies_to_tags=("soup",),
            flavor_note_id="Rasa lebih ringan",
            flavor_note_en="Lighter flavour",
        )
        assert s.applies_to_tags == ("soup",)
        assert s.flavor_note_en == "Lighter flavour"

    def test_is_frozen(self):
        s = SwapRule(
            id="swap-x",
            from_commodity="a",
            to_commodity="b",
            ratio_permille=1000,
        )
        with pytest.raises((dataclasses.FrozenInstanceError, TypeError)):
            s.ratio_permille = 2000  # type: ignore[misc]


class TestHousehold:
    def test_construction_minimal(self):
        h = Household(id="rumah-sari", adults=2, children=2)
        assert h.id == "rumah-sari"
        assert h.adults == 2
        assert h.children == 2
        assert h.child_factor_permille == 500
        assert h.province == ""

    def test_construction_full(self):
        h = Household(
            id="rumah-sari",
            adults=2,
            children=2,
            child_factor_permille=600,
            province="Banten",
        )
        assert h.child_factor_permille == 600
        assert h.province == "Banten"

    def test_is_frozen(self):
        h = Household(id="rumah-sari", adults=2, children=2)
        with pytest.raises((dataclasses.FrozenInstanceError, TypeError)):
            h.adults = 99  # type: ignore[misc]


class TestValidateRecipe:
    def _catalogue(self):
        return {
            "tomat": Commodity(
                id="tomat",
                name_id="Tomat",
                name_en="Tomato",
                base_unit="g",
                category="vegetable",
            ),
            "bawang-merah": Commodity(
                id="bawang-merah",
                name_id="Bawang Merah",
                name_en="Shallot",
                base_unit="g",
                category="vegetable",
            ),
        }

    def _recipe(self, *commodity_ids):
        lines = tuple(RecipeLine(commodity_id=cid, qty_base=50) for cid in commodity_ids)
        return Recipe(
            id="test-recipe",
            name_id="Resep Test",
            name_en="Test Recipe",
            lines=lines,
        )

    def test_passes_when_all_commodities_present(self):
        recipe = self._recipe("tomat", "bawang-merah")
        validate_recipe(recipe, self._catalogue())  # no exception

    def test_passes_for_empty_recipe(self):
        recipe = self._recipe()
        validate_recipe(recipe, self._catalogue())  # no exception

    def test_raises_for_missing_commodity(self):
        recipe = self._recipe("tomat", "cabai-rawit")  # cabai-rawit not in catalogue
        with pytest.raises(EngineValidationError):
            validate_recipe(recipe, self._catalogue())

    def test_error_message_names_missing_commodity_id(self):
        recipe = self._recipe("cabai-rawit")
        with pytest.raises(EngineValidationError, match="cabai-rawit"):
            validate_recipe(recipe, self._catalogue())

    def test_error_message_names_recipe_id(self):
        recipe = self._recipe("missing-ingredient")
        with pytest.raises(EngineValidationError, match="test-recipe"):
            validate_recipe(recipe, self._catalogue())

    def test_error_message_format(self):
        recipe = self._recipe("x-missing")
        with pytest.raises(
            EngineValidationError,
            match="Recipe 'test-recipe': commodity 'x-missing' not found in commodity catalogue",
        ):
            validate_recipe(recipe, self._catalogue())

    def test_raises_for_all_missing(self):
        recipe = self._recipe("a", "b", "c")
        with pytest.raises(EngineValidationError):
            validate_recipe(recipe, {})
