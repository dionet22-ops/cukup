"""Unit tests for market.py (Radar Pasar movers).

Hand-checked scenario (1 adult, portion factor 1000, 3 slots of recipe "r"):
    recipe r lines: cabai 20 g, telur 60 g, bawang 10 g, garam 5 g
    prices prev: cabai 100000, telur 30000, bawang 40000          (garam: none)
    prices now : cabai  90000, telur 33000                        (bawang, garam: none)
    plan qty: cabai 60 g, telur 180 g

    cabai: prev 100000*60*1000/1e6 = 6000, now 90000*60*1000/1e6 = 5400, impact -600, -1000 bps
    telur: prev 30000*180*1000/1e6 = 5400, now 33000*180*1000/1e6 = 5940, impact +540, +1000 bps
    missing: bawang -> ("now",), garam -> ("prev", "now")
"""

import pytest

from app.engine.market import market_movers
from app.engine.money import EngineValidationError
from app.engine.planner import SlotAssignment
from app.engine.prices import PriceResolver
from app.engine.units import Commodity, Household, Recipe, RecipeLine


def _commodity(cid: str) -> Commodity:
    return Commodity(id=cid, name_id=cid, name_en=cid, base_unit="g", category="test")


COMMODITIES = {c: _commodity(c) for c in ("cabai", "telur", "bawang", "garam")}
RECIPE = Recipe(
    id="r",
    name_id="R",
    name_en="R",
    lines=(
        RecipeLine("cabai", 20),
        RecipeLine("telur", 60),
        RecipeLine("bawang", 10),
        RecipeLine("garam", 5),
    ),
)
HOUSEHOLD = Household(id="h", adults=1, children=0)
SLOTS = tuple(SlotAssignment(slot_index=i, day=i, recipe_id="r", cost=0) for i in range(3))


def _resolver(prices: dict[str, int], period: str) -> PriceResolver:
    return PriceResolver(prices, {}, {}, period)


def _run():
    return market_movers(
        "nasional:2026-10:aaaaaaaa",
        "nasional:2026-11:bbbbbbbb",
        _resolver({"cabai": 100000, "telur": 30000, "bawang": 40000}, "2026-10"),
        _resolver({"cabai": 90000, "telur": 33000}, "2026-11"),
        (RECIPE,),
        SLOTS,
        HOUSEHOLD,
        COMMODITIES,
    )


def test_movers_hand_checked_values() -> None:
    result = _run()
    assert [m.commodity_id for m in result.movers] == ["cabai", "telur"]
    cabai, telur = result.movers
    assert (cabai.cost_prev, cabai.cost_now, cabai.impact, cabai.delta_bps) == (
        6000,
        5400,
        -600,
        -1000,
    )
    assert cabai.delta_rupiah == -10000
    assert (telur.cost_prev, telur.cost_now, telur.impact, telur.delta_bps) == (
        5400,
        5940,
        540,
        1000,
    )
    assert result.total_impact == -60


def test_missing_commodities_reported_not_listed() -> None:
    result = _run()
    assert {m.commodity_id for m in result.movers}.isdisjoint({"bawang", "garam"})
    assert [(m.commodity_id, m.missing_in) for m in result.missing] == [
        ("bawang", ("now",)),
        ("garam", ("prev", "now")),
    ]


def test_snapshot_ids_echoed() -> None:
    result = _run()
    assert result.snapshot_prev_id == "nasional:2026-10:aaaaaaaa"
    assert result.snapshot_now_id == "nasional:2026-11:bbbbbbbb"


def test_equal_impact_ties_broken_by_commodity_id() -> None:
    recipe = Recipe(
        id="r", name_id="R", name_en="R", lines=(RecipeLine("telur", 100), RecipeLine("cabai", 100))
    )
    result = market_movers(
        "p",
        "n",
        _resolver({"cabai": 10000, "telur": 10000}, "2026-10"),
        _resolver({"cabai": 11000, "telur": 11000}, "2026-11"),
        (recipe,),
        (SlotAssignment(0, 0, "r", 0),),
        HOUSEHOLD,
        COMMODITIES,
    )
    assert [m.commodity_id for m in result.movers] == ["cabai", "telur"]


def test_slot_with_unknown_recipe_raises() -> None:
    with pytest.raises(EngineValidationError):
        market_movers(
            "p",
            "n",
            _resolver({}, "2026-10"),
            _resolver({}, "2026-11"),
            (RECIPE,),
            (SlotAssignment(0, 0, "ghost", 0),),
            HOUSEHOLD,
            COMMODITIES,
        )
