"""polish-v2 task 3.3 (requirement 14.4): the committed demo bundle is byte-identical to a fresh
build from the Engine. Any difference in any file (content, extra file, missing file) fails."""

from __future__ import annotations

import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SCRIPT = ROOT / "scripts" / "make_demo_bundle.py"
COMMITTED = ROOT / "frontend" / "public" / "demo-bundle"
REGEN_HINT = (
    "run `uv run --project backend python scripts/make_demo_bundle.py` and commit the result"
)


def _load_script():
    spec = importlib.util.spec_from_file_location("make_demo_bundle_sync", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


def _snapshot(directory: Path) -> dict[str, bytes]:
    return {
        p.relative_to(directory).as_posix(): p.read_bytes()
        for p in sorted(directory.rglob("*"))
        if p.is_file()
    }


def test_committed_bundle_matches_fresh_build_byte_for_byte(tmp_path: Path) -> None:
    assert COMMITTED.is_dir(), f"committed bundle missing at {COMMITTED}: {REGEN_HINT}"
    fresh_dir = tmp_path / "fresh"
    _load_script().build_bundle(fresh_dir)

    committed, fresh = _snapshot(COMMITTED), _snapshot(fresh_dir)
    assert "index.json" in fresh
    missing = sorted(set(fresh) - set(committed))
    extra = sorted(set(committed) - set(fresh))
    differing = sorted(n for n in set(fresh) & set(committed) if fresh[n] != committed[n])
    assert not (missing or extra or differing), (
        f"demo bundle is stale; {REGEN_HINT}. "
        f"missing={missing[:5]} extra={extra[:5]} differing={differing[:5]}"
    )
