"""dapur-app task 12.2: the demo bundle generator is deterministic and complete, and the bundle
committed under frontend/public/demo-bundle matches a fresh build (so it is never stale)."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
SCRIPT = ROOT / "scripts" / "make_demo_bundle.py"
COMMITTED = ROOT / "frontend" / "public" / "demo-bundle"


def _load_script():
    spec = importlib.util.spec_from_file_location("make_demo_bundle", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


bundle = _load_script()


def _snapshot(directory: Path) -> dict[str, bytes]:
    return {p.name: p.read_bytes() for p in sorted(directory.glob("*.json"))}


def _recipes() -> list[dict]:
    from fastapi.testclient import TestClient

    from app.main import app

    return TestClient(app).get("/api/v1/recipes").json()["recipes"]


def test_build_is_byte_deterministic(tmp_path: Path) -> None:
    first, second = tmp_path / "a", tmp_path / "b"
    bundle.build_bundle(first)
    bundle.build_bundle(second)
    assert _snapshot(first) == _snapshot(second)


def test_bundle_covers_the_demo_requests(tmp_path: Path) -> None:
    index = bundle.build_bundle(tmp_path)
    keys = list(index["entries"])
    demo = json.loads((ROOT / "data" / "seed" / "demo_household.json").read_text("utf-8"))
    assert "GET /api/v1/recipes" in keys
    assert "GET /api/v1/demo/household" in keys
    assert "GET /api/v1/prices?period=2026-11&province=nasional" in keys
    # Favourites (Beranda) and every recipe (Buku Resep grid).
    assert sum(k.startswith("POST /api/v1/dishes/ranking ") for k in keys) == 2
    for recipe_id in demo["favorite_recipe_ids"]:
        assert any(k.startswith(f"POST /api/v1/dishes/{recipe_id}/delta ") for k in keys)
    assert (
        sum(k.startswith("POST /api/v1/plan/shopping-list ") for k in keys) == 15
    )  # 5 weeks x 3 variants
    assert sum(k.startswith("POST /api/v1/dompet/breathing-room ") for k in keys) == 2
    # superapp-v1 2.9: demo Saved_Schedule, its needs, the no-spend budget and one slot per dish.
    assert len(demo["demo_schedule"]) == 14
    assert {s["date"] for s in demo["demo_schedule"]} == {f"2026-11-0{d}" for d in range(2, 9)}
    # Entries that keep their `request` (all except the single-slot variants, which are keyed only).
    cost_entries = [
        e
        for k, e in index["entries"].items()
        if k.startswith("POST /api/v1/schedule/cost ") and "request" in e
    ]
    full = [e for e in cost_entries if len(e["request"]["body"]["slots"]) == 14]
    assert len(full) == 1
    # Single-slot variants: 14 filled slots x (7 other dishes + portions +1) = 112, plus the 7
    # empty slots (Pagi on each of the 7 days) x 8 dishes = 56, so 168. Each has three entries:
    # draft impact (cost + compare_to), cost and needs.
    variants = bundle.single_slot_variants(demo["demo_schedule"], [r["id"] for r in _recipes()])
    assert len(variants) == 168
    assert sum(k.startswith("POST /api/v1/schedule/cost ") for k in keys) == (
        len(cost_entries) + 2 * len(variants)
    )
    assert sum(k.startswith("POST /api/v1/schedule/needs ") for k in keys) == 1 + len(variants)
    budget = demo["demo_kitchen_budget"]["amount_rp"]
    assert f'POST /api/v1/budget/remaining {{"budget":{budget},"purchases":[]}}' in keys
    # Dish detail (task 3.1): one slot per dish and portions 1..DETAIL_PORTIONS_MAX, with lines.
    one_slot = [e for e in cost_entries if len(e["request"]["body"]["slots"]) == 1]
    assert len(one_slot) == len(_recipes()) * bundle.DETAIL_PORTIONS_MAX
    for e in one_slot:
        slot = e["request"]["body"]["slots"][0]
        assert (slot["date"], slot["meal"]) == ("2026-11-02", "siang")
        body = json.loads((tmp_path / e["file"]).read_text("utf-8"))
        assert body["slots"][0]["lines"]
    for entry in index["entries"].values():
        assert (tmp_path / entry["file"]).is_file()
        assert entry["status"] in (200, 409)
        if entry["status"] == 409:
            body = json.loads((tmp_path / entry["file"]).read_text("utf-8"))
            assert body["detail"]["code"] == "missing_price"


def test_every_recipe_has_a_bundled_detail_answer(tmp_path: Path) -> None:
    """buku-resep 2: each recipe's delta and swaps are in the bundle, either a 200 answer or the
    Engine's real 409 `missing_price` answer, never absent (no "Perlu koneksi" in demo)."""
    index = bundle.build_bundle(tmp_path)
    entries = index["entries"]
    demo = json.loads((ROOT / "data" / "seed" / "demo_household.json").read_text("utf-8"))
    household = {
        "adults": demo["adults"],
        "children": demo["children"],
        "child_factor_permille": demo["child_factor_permille"],
    }
    common = {"household": household, "province": demo["province"], "user_overrides": {}}
    prev = demo["demo_snapshot_prev"].split(":")[1]
    now = demo["demo_snapshot_now"].split(":")[1]
    statuses: dict[str, int] = {}
    for recipe in _recipes():
        rid = recipe["id"]
        delta_key = bundle.request_key(
            "POST",
            f"/api/v1/dishes/{rid}/delta",
            {**common, "period_prev": prev, "period_now": now},
        )
        swaps_key = bundle.request_key(
            "POST", "/api/v1/swaps/evaluate", {**common, "recipe_id": rid, "period": now}
        )
        for key in (delta_key, swaps_key):
            assert key in entries, key[:80]
            entry = entries[key]
            body = json.loads((tmp_path / entry["file"]).read_text("utf-8"))
            if entry["status"] == 409:
                assert body["detail"]["code"] == "missing_price"
                assert "kecap_manis" in body["detail"]["commodity_ids"]
            else:
                assert entry["status"] == 200
        statuses[rid] = entries[delta_key]["status"]
    assert {r for r, s in statuses.items() if s == 409} == {
        "tumis_kangkung",
        "tempe_orek",
        "semur_daging",
    }
    # The grid request: every recipe, in GET /recipes order; unpriced ones listed, not errors.
    grid_key = bundle.request_key(
        "POST",
        "/api/v1/dishes/ranking",
        {
            **common,
            "recipe_ids": [r["id"] for r in _recipes()],
            "period_prev": prev,
            "period_now": now,
        },
    )
    grid = json.loads((tmp_path / entries[grid_key]["file"]).read_text("utf-8"))
    assert {u["recipe_id"] for u in grid["unpriced"]} == {
        "tumis_kangkung",
        "tempe_orek",
        "semur_daging",
    }
    assert len(grid["ranked"]) + len(grid["unpriced"]) == len(_recipes())


def test_single_slot_variants_cover_every_swap_and_portion_step() -> None:
    demo = json.loads((ROOT / "data" / "seed" / "demo_household.json").read_text("utf-8"))
    schedule = demo["demo_schedule"]
    ids = [r["id"] for r in _recipes()]
    variants = bundle.single_slot_variants(schedule, ids)
    assert len(ids) == 8
    swaps = len(schedule) * (len(ids) - 1 + 1)  # portions are 1: only +1 is valid
    assert swaps == 112
    assert len(variants) == swaps + 7 * len(ids)
    swap_variants, fill_variants = variants[:swaps], variants[swaps:]
    for variant in swap_variants:
        changed = [a for a, b in zip(schedule, variant, strict=True) if a != b]
        assert len(variant) == len(schedule)
        assert len(changed) == 1
    swapped = {
        (v[i]["date"], v[i]["meal"], v[i]["recipe_id"]) for v in swap_variants for i in range(14)
    }
    for slot in schedule:
        for other in ids:
            if other != slot["recipe_id"]:
                assert (slot["date"], slot["meal"], other) in swapped

    # Filling an empty slot: the schedule plus exactly one new slot at 1 portion, every empty
    # (date, meal) of the week x every dish, in the frontend's draft order.
    filled = {(s["date"], s["meal"]) for s in schedule}
    dates = sorted({s["date"] for s in schedule})
    empty = [(d, m) for d in dates for m in ("pagi", "siang", "malam") if (d, m) not in filled]
    assert empty == [(d, "pagi") for d in dates]
    added: set[tuple[str, str, str]] = set()
    for variant in fill_variants:
        assert len(variant) == len(schedule) + 1
        new = [s for s in variant if (s["date"], s["meal"]) not in filled]
        assert len(new) == 1 and new[0]["portions"] == 1
        assert [s for s in variant if s not in new] == schedule
        order = [(s["date"], ("pagi", "siang", "malam").index(s["meal"])) for s in variant]
        assert order == sorted(order)
        added.add((new[0]["date"], new[0]["meal"], new[0]["recipe_id"]))
    assert added == {(d, m, r) for d, m in empty for r in ids}


@pytest.mark.skipif(not COMMITTED.is_dir(), reason="bundle not generated yet")
def test_precomputed_swap_entries_equal_a_fresh_engine_call() -> None:
    """Sample of single-slot swaps: draft impact, cost and needs in the committed bundle are the
    bytes a fresh Engine call returns for the request the frontend sends."""
    from fastapi.testclient import TestClient

    from app.main import app

    client = TestClient(app)
    index = json.loads((COMMITTED / "index.json").read_text("utf-8"))["entries"]
    demo = json.loads((ROOT / "data" / "seed" / "demo_household.json").read_text("utf-8"))
    schedule = demo["demo_schedule"]
    common = {
        "household": {
            "adults": demo["adults"],
            "children": demo["children"],
            "child_factor_permille": demo["child_factor_permille"],
        },
        "province": demo["province"],
        "period": demo["demo_snapshot_now"].split(":")[1],
        "user_overrides": {},
    }
    variants = bundle.single_slot_variants(schedule, [r["id"] for r in _recipes()])
    # Swaps first (112), then fills of empty slots; the last ones fill Pagi on Sun 8 Nov.
    sample = [
        variants[0],
        variants[56],
        variants[13],
        variants[50],
        variants[112],  # first fill: Pagi 2 Nov
        variants[140],
        variants[-1],
    ]
    for variant in sample:
        requests = [
            ("/api/v1/schedule/cost", {**common, "slots": variant, "compare_to": schedule}),
            ("/api/v1/schedule/cost", {**common, "slots": variant}),
            ("/api/v1/schedule/needs", {**common, "slots": variant}),
        ]
        for path, body in requests:
            entry = index[bundle.request_key("POST", path, body)]
            fresh = client.post(path, json=body)
            assert fresh.status_code == 200
            assert (COMMITTED / entry["file"]).read_bytes() == fresh.content


def test_request_key_matches_canonical_form() -> None:
    assert bundle.request_key("GET", "/api/v1/recipes") == "GET /api/v1/recipes"
    assert bundle.request_key("POST", "/x", {"b": 1, "a": [2, {"d": None, "c": "é"}]}) == (
        'POST /x {"a":[2,{"c":"\\u00e9","d":null}],"b":1}'
    )


@pytest.mark.skipif(not COMMITTED.is_dir(), reason="bundle not generated yet")
def test_committed_bundle_is_up_to_date(tmp_path: Path) -> None:
    bundle.build_bundle(tmp_path)
    assert _snapshot(COMMITTED) == _snapshot(tmp_path), (
        "frontend/public/demo-bundle is stale: run "
        "`uv run --project backend python scripts/make_demo_bundle.py`"
    )


def test_failed_build_leaves_existing_bundle_unchanged(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """polish-v2 3.1: a failing request names its step, raises, and keeps the old bundle."""
    out = tmp_path / "bundle"
    out.mkdir()
    (out / "index.json").write_bytes(b"old")
    before = _snapshot(out)

    class _Failing:
        status_code = 500
        text = "boom"
        content = b""

    class _FailingClient:
        def __init__(self, _app) -> None:
            pass

        def get(self, _path):
            return _Failing()

        post = get

    monkeypatch.setattr(bundle, "TestClient", _FailingClient)
    with pytest.raises(bundle.BundleError) as excinfo:
        bundle.build_bundle(out)
    assert excinfo.value.step == "GET /api/v1/recipes"
    assert _snapshot(out) == before
    assert not (tmp_path / ".bundle.tmp").exists()
