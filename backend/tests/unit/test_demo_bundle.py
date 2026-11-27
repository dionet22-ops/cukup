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
    assert sum(k.startswith("POST /api/v1/dishes/ranking ") for k in keys) == 1
    for recipe_id in demo["favorite_recipe_ids"]:
        assert any(k.startswith(f"POST /api/v1/dishes/{recipe_id}/delta ") for k in keys)
    assert (
        sum(k.startswith("POST /api/v1/plan/shopping-list ") for k in keys) == 15
    )  # 5 weeks x 3 variants
    assert sum(k.startswith("POST /api/v1/dompet/breathing-room ") for k in keys) == 2
    for entry in index["entries"].values():
        assert (tmp_path / entry["file"]).is_file()
        assert entry["status"] == 200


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
