"""Red regression test for polish-v2 C02 (shopping quantity basis).

Spec task: polish-v2 1.1. Requirements 1.1, 1.2, 1.4, 1.8, 1.9.

A shopping line must expose the family quantity (portion-scaled) next to the
one-adult quantity, and its cost must be computed from the family quantity.

Fictional fixture:
    total_qty_base            = 140 g (one-adult quantity)
    price                     = Rp99.200 per kg
    portion_factor_permille   = 3000 (2 adults + 2 children at 500 permille)
    qty_family_base           = 140 * 3000 / 1000 = 420 g
    cost                      = 99200 * 420 / 1000 = 41_664
"""

from app.engine.planner import SlotAssignment
from app.engine.prices import PriceResolver
from app.engine.shopping import shopping_list
from app.engine.units import Commodity, Household, Recipe, RecipeLine

COMMODITIES = {
    "cabai_uji": Commodity(
        id="cabai_uji",
        name_id="Cabai Uji",
        name_en="Test Chili",
        base_unit="g",
        category="vegetable",
    ),
}

RECIPE = Recipe(
    id="masakan_uji",
    name_id="Masakan Uji",
    name_en="Test Dish",
    servings_ref=1,
    tags=(),
    protein_tag="none",
    lines=(RecipeLine(commodity_id="cabai_uji", qty_base=140),),
)

HOUSEHOLD = Household(
    id="keluarga_uji",
    adults=2,
    children=2,
    child_factor_permille=500,
    province="nasional",
)


def test_shopping_line_exposes_family_quantity_and_costs_from_it() -> None:
    result = shopping_list(
        week_slots=[SlotAssignment(slot_index=0, day=0, recipe_id="masakan_uji", cost=0)],
        recipes={"masakan_uji": RECIPE},
        staples=(),
        days_in_week=7,
        household=HOUSEHOLD,
        commodities=COMMODITIES,
        resolver=PriceResolver(
            snapshot_prices={"cabai_uji": 99200},
            reference_prices={},
            user_overrides={},
            period="2026-11",
        ),
    )
    (line,) = result.lines
    assert line.total_qty_base == 140  # one-adult quantity unchanged
    assert line.qty_family_base == 420  # fails today: field does not exist
    assert line.cost == 41_664
    assert result.total == 41_664


# --- polish-v2 2.1: input validation (Requirement 1.12) ---------------------

import pytest  # noqa: E402

from app.engine.money import EngineValidationError  # noqa: E402
from app.engine.planner import StapleSetting  # noqa: E402


def _resolver() -> PriceResolver:
    return PriceResolver(
        snapshot_prices={"cabai_uji": 99200},
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )


def test_negative_portion_factor_raises() -> None:
    bad = Household(
        id="keluarga_uji", adults=1, children=1, child_factor_permille=-2000, province="nasional"
    )
    with pytest.raises(EngineValidationError):
        shopping_list(
            week_slots=[SlotAssignment(slot_index=0, day=0, recipe_id="masakan_uji", cost=0)],
            recipes={"masakan_uji": RECIPE},
            staples=(),
            days_in_week=7,
            household=bad,
            commodities=COMMODITIES,
            resolver=_resolver(),
        )


def test_negative_total_qty_raises() -> None:
    with pytest.raises(EngineValidationError):
        shopping_list(
            week_slots=[],
            recipes={},
            staples=(StapleSetting(commodity_id="cabai_uji", qty_base_per_portion_per_day=-1),),
            days_in_week=7,
            household=HOUSEHOLD,
            commodities=COMMODITIES,
            resolver=_resolver(),
        )
