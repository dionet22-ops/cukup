"""Task 16.1: the demo household and its two pinned snapshots produce stable output.

Golden values were produced by the engine and cross-checked by hand for telur_balado and
sayur_asam (see test_api.py for the arithmetic). The product pitch figures ("sayur asam +38%")
are illustrative; these computed values are the authoritative demo numbers (Req 13.4).
"""

from __future__ import annotations

import importlib.util
import json
import shutil
from pathlib import Path

import pytest

import app.db.seed as seed_module
from app.db.seed import (
    compute_snapshot_id,
    data_dir,
    load_catalog,
    load_price_context,
    load_snapshot,
)
from app.engine.costing import recipe_cost
from app.engine.delta import compare
from app.engine.prices import PriceResolver
from app.engine.units import Household

PREV_ID = "nasional:2026-10:0e2e236f"
NOW_ID = "nasional:2026-11:d85ed97f"

# recipe_id -> (cost_prev, cost_now, delta_rupiah, delta_bps) for 2 adults + 2 children
GOLDEN = {
    "telur_balado": (13971, 14821, 850, 608),
    "ayam_goreng_bumbu_kuning": (24908, 24826, -82, -33),
    "sambal_goreng_ayam": (27015, 27724, 709, 262),
    "sayur_lodeh": (18389, 18421, 32, 17),
    "sayur_asam": (10269, 10467, 198, 193),
}


def _import_script_id_function():
    path = Path(__file__).resolve().parents[3] / "scripts" / "import_prices.py"
    spec = importlib.util.spec_from_file_location("import_prices", path)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module.snapshot_id


def test_demo_file_pins_both_snapshot_ids() -> None:
    demo = load_catalog().demo
    assert demo["demo_snapshot_prev"] == PREV_ID
    assert demo["demo_snapshot_now"] == NOW_ID


@pytest.mark.parametrize(("period", "expected"), [("2026-10", PREV_ID), ("2026-11", NOW_ID)])
def test_snapshot_ids_match_content_and_import_script(period: str, expected: str) -> None:
    snapshot = load_snapshot("nasional", period)  # recomputes and verifies the stored id
    assert snapshot is not None and snapshot.id == expected
    doc = json.loads((data_dir() / "prices" / "nasional" / f"{period}.json").read_text("utf-8"))
    assert compute_snapshot_id("nasional", period, doc["prices"]) == expected
    assert _import_script_id_function()("nasional", period, doc["prices"]) == expected


def _demo_costs() -> dict[str, tuple[int, int]]:
    catalog = load_catalog()
    demo = catalog.demo
    household = Household(
        id="d",
        adults=demo["adults"],
        children=demo["children"],
        child_factor_permille=demo["child_factor_permille"],
    )
    out = {}
    for rid in demo["favorite_recipe_ids"]:
        totals = []
        for period in ("2026-10", "2026-11"):
            ctx = load_price_context(demo["province"], period)
            resolver = PriceResolver(ctx.prices, catalog.reference_prices, {}, period)
            totals.append(
                recipe_cost(catalog.recipes[rid], household, catalog.commodities, resolver).total
            )
        out[rid] = (totals[0], totals[1])
    return out


def test_other_price_data_does_not_change_pinned_results(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Extra snapshots (other province, other period) cannot alter the pinned national numbers."""
    baseline = _demo_costs()

    work = tmp_path / "data"
    shutil.copytree(data_dir(), work)
    extra = {
        "period": "2026-11",
        "price_snapshot_id": "",
        "prices": [{"commodity_id": "telur_ayam_ras", "price_per_ref_unit": 99999}],
        "province": "banten",
        "source": "test",
    }
    extra["price_snapshot_id"] = compute_snapshot_id("banten", "2026-11", extra["prices"])
    (work / "prices" / "banten").mkdir()
    (work / "prices" / "banten" / "2026-11.json").write_text(json.dumps(extra), encoding="utf-8")
    later = {**extra, "province": "nasional", "period": "2026-12"}
    later["price_snapshot_id"] = compute_snapshot_id("nasional", "2026-12", later["prices"])
    (work / "prices" / "nasional" / "2026-12.json").write_text(json.dumps(later), encoding="utf-8")

    monkeypatch.setenv("CUKUP_DATA_DIR", str(work))
    _clear_caches()
    try:
        assert load_price_context("nasional", "2026-11").snapshot_id == NOW_ID
        assert load_price_context("nasional", "2026-10").snapshot_id == PREV_ID
        assert _demo_costs() == baseline
    finally:
        monkeypatch.undo()
        _clear_caches()


def _clear_caches() -> None:
    seed_module._load_catalog.cache_clear()
    seed_module._load_snapshot.cache_clear()


def test_tampered_snapshot_is_rejected(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    work = tmp_path / "data"
    shutil.copytree(data_dir(), work)
    path = work / "prices" / "nasional" / "2026-11.json"
    doc = json.loads(path.read_text("utf-8"))
    doc["prices"][0]["price_per_ref_unit"] += 1
    path.write_text(json.dumps(doc), encoding="utf-8")
    monkeypatch.setenv("CUKUP_DATA_DIR", str(work))
    _clear_caches()
    try:
        with pytest.raises(seed_module.SnapshotIntegrityError):
            load_snapshot("nasional", "2026-11")
    finally:
        monkeypatch.undo()
        _clear_caches()


def test_favorites_are_fully_priced_in_both_periods() -> None:
    catalog = load_catalog()
    demo = catalog.demo
    for period in ("2026-10", "2026-11"):
        ctx = load_price_context(demo["province"], period)
        resolver = PriceResolver(ctx.prices, catalog.reference_prices, {}, period)
        for rid in demo["favorite_recipe_ids"]:
            for line in catalog.recipes[rid].lines:
                resolver.resolve(line.commodity_id)  # raises MissingPriceError if unpriced


def test_golden_dish_costs_and_deltas() -> None:
    catalog = load_catalog()
    demo = catalog.demo
    household = Household(
        id=demo["id"],
        adults=demo["adults"],
        children=demo["children"],
        child_factor_permille=demo["child_factor_permille"],
    )
    resolvers = {}
    for period in ("2026-10", "2026-11"):
        ctx = load_price_context(demo["province"], period)
        resolvers[period] = PriceResolver(ctx.prices, catalog.reference_prices, {}, period)

    assert set(GOLDEN) == set(demo["favorite_recipe_ids"])
    for rid, (prev, now, delta_rupiah, bps) in GOLDEN.items():
        recipe = catalog.recipes[rid]
        delta = compare(
            recipe_cost(recipe, household, catalog.commodities, resolvers["2026-10"]),
            recipe_cost(recipe, household, catalog.commodities, resolvers["2026-11"]),
        )
        assert (delta.cost_prev, delta.cost_now, delta.delta_rupiah, delta.delta_bps) == (
            prev,
            now,
            delta_rupiah,
            bps,
        ), rid
