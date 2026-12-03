"""seed.py — Load seed data and price snapshots from versioned JSON files.

I/O lives here, never in `engine/`. Files are read-only inputs; nothing is written. The data
directory defaults to `<repo>/data` and can be overridden with CUKUP_DATA_DIR.

Snapshot integrity: `price_snapshot_id` is recomputed from the file's content using the same
canonical form as `scripts/import_prices.py` and must match the stored id.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.engine.money import EngineValidationError
from app.engine.units import Commodity, Recipe, RecipeLine, SwapRule, validate_recipe

_SAFE_NAME = re.compile(r"^[a-z0-9_-]{1,40}$")
_PERIOD = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")
NATIONAL = "nasional"


class SnapshotNotFound(EngineValidationError):
    """No price snapshot exists for the requested province and period."""


class SnapshotIntegrityError(Exception):
    """A snapshot file's stored id does not match its content."""


@dataclass(frozen=True)
class Snapshot:
    """A pinned monthly price snapshot.

    Attributes:
        id:       "<province>:<period>:<8 hex>".
        province: Province slug.
        period:   "YYYY-MM".
        prices:   commodity_id -> Rupiah per reference unit.
        source:   Human-readable source description.
    """

    id: str
    province: str
    period: str
    prices: dict[str, int]
    source: str


@dataclass(frozen=True)
class Catalog:
    """All seed data needed by the API.

    Attributes:
        commodities:      id -> Commodity.
        recipes:          id -> Recipe (validated against commodities).
        swap_rules:       Curated rules in file order.
        reference_prices: commodity_id -> {"price_per_ref_unit": int|None, "as_of": str|None,
                          "basis_note": str}.
        demo:             Demo household document (fictional).
    """

    commodities: dict[str, Commodity]
    recipes: dict[str, Recipe]
    swap_rules: tuple[SwapRule, ...]
    reference_prices: dict[str, dict[str, Any]]
    demo: dict[str, Any]
    recipe_steps: dict[str, dict[str, list[dict[str, str]]]] = field(default_factory=dict)


def data_dir() -> Path:
    """Return the data directory (CUKUP_DATA_DIR or `<repo>/data`)."""
    override = os.environ.get("CUKUP_DATA_DIR")
    if override:
        return Path(override)
    return Path(__file__).resolve().parents[3] / "data"


def compute_snapshot_id(province: str, period: str, prices: list[dict[str, Any]]) -> str:
    """Recompute a snapshot id with the same canonical form as scripts/import_prices.py.

    Args:
        province: Province slug.
        period:   "YYYY-MM".
        prices:   Entries with commodity_id and price_per_ref_unit (int Rupiah).

    Returns:
        "<province>:<period>:<first 8 hex of sha256 of canonical JSON>".
    """
    canonical = {
        "period": period,
        "prices": sorted(
            (
                {"commodity_id": p["commodity_id"], "price_per_ref_unit": p["price_per_ref_unit"]}
                for p in prices
            ),
            key=lambda x: x["commodity_id"],
        ),
        "province": province,
    }
    raw = json.dumps(canonical, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return f"{province}:{period}:{hashlib.sha256(raw).hexdigest()[:8]}"


def _read_json(path: Path) -> Any:
    with path.open(encoding="utf-8") as fh:
        return json.load(fh)


@lru_cache(maxsize=4)
def _load_catalog(directory: str) -> Catalog:
    seed = Path(directory) / "seed"
    commodities = {
        c["id"]: Commodity(
            id=c["id"],
            name_id=c["name_id"],
            name_en=c["name_en"],
            base_unit=c["base_unit"],
            category=c["category"],
            dish_label_id=c.get("dish_label_id", ""),
            dish_label_en=c.get("dish_label_en", ""),
        )
        for c in _read_json(seed / "commodities.json")
    }
    recipes: dict[str, Recipe] = {}
    recipe_steps: dict[str, dict[str, list[dict[str, str]]]] = {}
    for r in _read_json(seed / "recipes.json"):
        # Cooking steps are display text only; the Engine never reads them.
        recipe_steps[r["id"]] = {
            "steps_id": [dict(s) for s in r.get("steps_id", [])],
            "steps_en": [dict(s) for s in r.get("steps_en", [])],
        }
        recipe = Recipe(
            id=r["id"],
            name_id=r["name_id"],
            name_en=r["name_en"],
            servings_ref=r.get("servings_ref", 1),
            tags=tuple(r.get("tags", ())),
            protein_tag=r.get("protein_tag", "none"),
            lines=tuple(RecipeLine(ln["commodity_id"], ln["qty_base"]) for ln in r["lines"]),
            main_commodity_id=r.get("main_commodity_id"),
            name_pattern_id=r.get("name_pattern_id", ""),
            name_pattern_en=r.get("name_pattern_en", ""),
        )
        validate_recipe(recipe, commodities)
        recipes[recipe.id] = recipe
    swap_rules = tuple(
        SwapRule(
            id=s["id"],
            from_commodity=s["from_commodity"],
            to_commodity=s["to_commodity"],
            ratio_permille=s["ratio_permille"],
            applies_to_tags=tuple(s.get("applies_to_tags", ())),
            flavor_note_id=s.get("flavor_note_id", ""),
            flavor_note_en=s.get("flavor_note_en", ""),
        )
        for s in _read_json(seed / "swap_rules.json")
    )
    reference = {
        e["commodity_id"]: {
            "price_per_ref_unit": e.get("price_per_ref_unit"),
            "as_of": e.get("as_of"),
            "basis_note": e.get("basis_note", ""),
        }
        for e in _read_json(seed / "reference_prices.json")
    }
    return Catalog(
        commodities=commodities,
        recipes=recipes,
        swap_rules=swap_rules,
        reference_prices=reference,
        demo=_read_json(seed / "demo_household.json"),
        recipe_steps=recipe_steps,
    )


def load_catalog() -> Catalog:
    """Load (and cache) commodities, recipes, swap rules, reference prices and demo household."""
    return _load_catalog(str(data_dir()))


@lru_cache(maxsize=32)
def _load_snapshot(directory: str, province: str, period: str) -> Snapshot | None:
    path = Path(directory) / "prices" / province / f"{period}.json"
    if not path.is_file():
        return None
    doc = _read_json(path)
    expected = compute_snapshot_id(province, period, doc["prices"])
    if doc.get("price_snapshot_id") != expected:
        raise SnapshotIntegrityError(
            f"{path.name}: stored id {doc.get('price_snapshot_id')!r} != recomputed {expected!r}"
        )
    return Snapshot(
        id=expected,
        province=province,
        period=period,
        prices={p["commodity_id"]: p["price_per_ref_unit"] for p in doc["prices"]},
        source=doc.get("source", ""),
    )


def load_snapshot(province: str, period: str) -> Snapshot | None:
    """Load one snapshot, or None if the file does not exist.

    Args:
        province: Province slug (`[a-z0-9_-]{1,40}`).
        period:   "YYYY-MM".

    Raises:
        EngineValidationError:   Malformed province or period (guards the file path).
        SnapshotIntegrityError:  Stored id does not match file content.
    """
    if not _SAFE_NAME.fullmatch(province):
        raise EngineValidationError(f"invalid province {province!r}")
    if not _PERIOD.fullmatch(period):
        raise EngineValidationError(f"invalid period {period!r}, expected YYYY-MM")
    return _load_snapshot(str(data_dir()), province, period)


@dataclass(frozen=True)
class PriceContext:
    """Effective price table for a province and period.

    Attributes:
        snapshot_id: Id of the snapshot the prices come from (province's own if present).
        province:    Requested province.
        period:      "YYYY-MM".
        prices:      National prices overlaid with the province's own prices.
    """

    snapshot_id: str
    province: str
    period: str
    prices: dict[str, int]


def load_price_context(province: str, period: str) -> PriceContext:
    """Resolve the snapshot prices for a province: its own over the national average.

    Raises:
        SnapshotNotFound: Neither the province nor the national snapshot exists.
    """
    own = load_snapshot(province, period)
    national = load_snapshot(NATIONAL, period) if province != NATIONAL else own
    if own is None and national is None:
        raise SnapshotNotFound(f"no price snapshot for province '{province}', period '{period}'")
    if own is None:
        assert national is not None
        return PriceContext(national.id, province, period, dict(national.prices))
    prices = dict(national.prices) if national is not None else {}
    prices.update(own.prices)
    return PriceContext(own.id, province, period, prices)
