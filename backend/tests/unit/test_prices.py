"""Unit tests for engine/prices.py and the import_prices canonical snapshot files.

Covers:
- Canonical snapshot files exist and have correctly formatted price_snapshot_id.
- PriceResolver resolves known 2026-11 snapshot prices correctly.
- Null reference price raises MissingPriceError.
"""

import json
import re
from pathlib import Path

import pytest

from app.engine.prices import MissingPriceError, PriceResolver

# Project root: this file is at backend/tests/unit/, so go up 3 levels.
PROJECT_ROOT = Path(__file__).parents[3]

SNAPSHOT_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_]+:\d{4}-\d{2}:[0-9a-f]{8}$")


class TestCanonicalSnapshotFiles:
    """The import_prices.py output files exist and have valid price_snapshot_id fields."""

    def _load(self, province: str, period: str) -> dict:
        path = PROJECT_ROOT / "data" / "prices" / province / f"{period}.json"
        assert path.exists(), f"Canonical snapshot not found: {path}"
        with path.open(encoding="utf-8") as fh:
            return json.load(fh)

    def test_2026_10_exists_and_has_id(self) -> None:
        doc = self._load("nasional", "2026-10")
        sid = doc["price_snapshot_id"]
        assert SNAPSHOT_ID_PATTERN.match(sid), f"Bad snapshot id format: {sid!r}"
        assert sid.startswith("nasional:2026-10:"), f"Wrong prefix: {sid!r}"
        assert len(sid.split(":")[-1]) == 8

    def test_2026_11_exists_and_has_id(self) -> None:
        doc = self._load("nasional", "2026-11")
        sid = doc["price_snapshot_id"]
        assert SNAPSHOT_ID_PATTERN.match(sid), f"Bad snapshot id format: {sid!r}"
        assert sid.startswith("nasional:2026-11:"), f"Wrong prefix: {sid!r}"
        assert len(sid.split(":")[-1]) == 8

    def test_snapshot_id_is_deterministic(self) -> None:
        """The price_snapshot_id matches a recomputation from the file's own contents."""
        import hashlib
        import json as _json

        doc = self._load("nasional", "2026-11")
        province = doc["province"]
        period = doc["period"]
        prices = doc["prices"]

        # Replicate the canonical id formula from import_prices.py
        sorted_prices = sorted(
            [
                {
                    "commodity_id": p["commodity_id"],
                    "price_per_ref_unit": p["price_per_ref_unit"],
                }
                for p in prices
            ],
            key=lambda x: x["commodity_id"],
        )
        canonical = {
            "period": period,
            "prices": sorted_prices,
            "province": province,
        }
        raw_bytes = _json.dumps(canonical, sort_keys=True, separators=(",", ":")).encode("utf-8")
        sha_hex = hashlib.sha256(raw_bytes).hexdigest()
        recomputed_id = f"{province}:{period}:{sha_hex[:8]}"

        assert recomputed_id == doc["price_snapshot_id"]


class TestPriceResolverWith2026_11:
    """PriceResolver resolves prices from the 2026-11 canonical snapshot correctly."""

    @pytest.fixture(autouse=True)
    def _load_snapshot(self) -> None:
        path = PROJECT_ROOT / "data" / "prices" / "nasional" / "2026-11.json"
        with path.open(encoding="utf-8") as fh:
            doc = json.load(fh)
        self.snapshot_prices: dict[str, int] = {
            p["commodity_id"]: p["price_per_ref_unit"] for p in doc["prices"]
        }

    def test_cabai_merah_keriting(self) -> None:
        resolver = PriceResolver(
            snapshot_prices=self.snapshot_prices,
            reference_prices={},
            user_overrides={},
            period="2026-11",
        )
        result = resolver.resolve("cabai_merah_keriting")
        assert result.price_per_ref_unit == 99200
        assert result.source_tag == "snapshot"
        assert result.is_stale is False

    def test_telur_ayam_ras(self) -> None:
        resolver = PriceResolver(
            snapshot_prices=self.snapshot_prices,
            reference_prices={},
            user_overrides={},
            period="2026-11",
        )
        result = resolver.resolve("telur_ayam_ras")
        assert result.price_per_ref_unit == 28900
        assert result.source_tag == "snapshot"
        assert result.is_stale is False


class TestNullReferenceRaises:
    """Null price_per_ref_unit in reference raises MissingPriceError."""

    def test_null_reference_raises(self) -> None:
        resolver = PriceResolver(
            snapshot_prices={},
            reference_prices={"tempe": {"price_per_ref_unit": None, "as_of": None}},
            user_overrides={},
            period="2026-11",
        )
        with pytest.raises(MissingPriceError) as exc_info:
            resolver.resolve("tempe")
        assert exc_info.value.commodity_id == "tempe"

    def test_completely_missing_raises(self) -> None:
        resolver = PriceResolver(
            snapshot_prices={},
            reference_prices={},
            user_overrides={},
            period="2026-11",
        )
        with pytest.raises(MissingPriceError) as exc_info:
            resolver.resolve("kangkung")
        assert exc_info.value.commodity_id == "kangkung"
