"""import_prices.py — Convert raw price snapshot files to canonical signed snapshots.

Usage:
    python scripts/import_prices.py                                 # process all *.raw.json
    python scripts/import_prices.py data/prices/nasional/2026-10.raw.json

Each <province>/<YYYY-MM>.raw.json is validated, canonicalized, and written as
<province>/<YYYY-MM>.json with a deterministic price_snapshot_id:

    price_snapshot_id = "<province>:<period>:<first 8 hex chars of sha256 of canonical JSON>"

Canonical JSON = json.dumps(canonical_dict, sort_keys=True, separators=(',', ':'))
encoded as UTF-8.

No external dependencies — stdlib only.
"""

import glob
import hashlib
import json
import sys
from pathlib import Path


def _canonical_bytes(province: str, period: str, prices: list[dict]) -> bytes:
    """Return the UTF-8 bytes of the canonical JSON for a snapshot.

    canonical_dict has keys: province, period, prices (sorted by commodity_id).
    Serialized with sort_keys=True, no whitespace separators.
    """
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
    return json.dumps(canonical, sort_keys=True, separators=(",", ":")).encode("utf-8")


def snapshot_id(province: str, period: str, prices: list[dict]) -> str:
    """Compute price_snapshot_id for a snapshot.

    Returns "<province>:<period>:<first 8 hex chars of sha256 of canonical JSON>".
    This function is importable for unit testing without subprocess.
    """
    raw_bytes = _canonical_bytes(province, period, prices)
    sha_hex = hashlib.sha256(raw_bytes).hexdigest()
    return f"{province}:{period}:{sha_hex[:8]}"


def _validate_prices(raw_prices: list, source_path: str) -> None:
    """Raise ValueError if any entry is missing required fields or has invalid values."""
    for i, entry in enumerate(raw_prices):
        if "commodity_id" not in entry or not isinstance(entry["commodity_id"], str):
            raise ValueError(
                f"{source_path}: entry[{i}] missing or non-string 'commodity_id'"
            )
        if "price_per_ref_unit" not in entry:
            raise ValueError(
                f"{source_path}: entry[{i}] missing 'price_per_ref_unit'"
            )
        val = entry["price_per_ref_unit"]
        if not isinstance(val, int) or val <= 0:
            raise ValueError(
                f"{source_path}: entry[{i}] 'price_per_ref_unit' must be a positive int,"
                f" got {val!r}"
            )


def process_raw(raw_path: Path) -> Path:
    """Read a .raw.json file, validate, compute snapshot id, write canonical .json.

    Returns the path of the written canonical file.
    Raises ValueError on validation errors.
    """
    with raw_path.open(encoding="utf-8") as fh:
        raw = json.load(fh)

    province: str = raw["province"]
    period: str = raw["period"]
    raw_prices: list = raw["prices"]

    _validate_prices(raw_prices, str(raw_path))

    sid = snapshot_id(province, period, raw_prices)

    sorted_prices = sorted(
        [
            {
                "commodity_id": p["commodity_id"],
                "price_per_ref_unit": p["price_per_ref_unit"],
            }
            for p in raw_prices
        ],
        key=lambda x: x["commodity_id"],
    )

    canonical_doc = {
        "period": period,
        "price_snapshot_id": sid,
        "prices": sorted_prices,
        "province": province,
        "source": raw.get("source", ""),
        "source_date": raw.get("source_date", ""),
        "source_url": raw.get("source_url", ""),
    }

    out_path = raw_path.with_suffix("")  # removes ".raw.json" → "<name>"
    # raw_path is e.g. 2026-10.raw.json — with_suffix drops ".json", leaving 2026-10.raw
    # We need to strip both extensions.
    stem = raw_path.name  # "2026-10.raw.json"
    if stem.endswith(".raw.json"):
        base = stem[: -len(".raw.json")]
        out_path = raw_path.parent / f"{base}.json"
    else:
        out_path = raw_path.with_suffix(".json")

    with out_path.open("w", encoding="utf-8") as fh:
        json.dump(canonical_doc, fh, indent=2, sort_keys=True)
        fh.write("\n")

    print(f"Written: {out_path}  id={sid}")
    return out_path


def main(argv: list[str]) -> int:
    if len(argv) >= 2:
        targets = [Path(p) for p in argv[1:]]
    else:
        # Find all raw files relative to the project root (where this script lives's parent)
        script_dir = Path(__file__).parent
        project_root = script_dir.parent
        targets = [
            Path(p)
            for p in glob.glob(
                str(project_root / "data" / "prices" / "**" / "*.raw.json"),
                recursive=True,
            )
        ]

    if not targets:
        print("No .raw.json files found.", file=sys.stderr)
        return 1

    errors = 0
    for raw_path in targets:
        try:
            process_raw(raw_path)
        except (ValueError, KeyError, TypeError) as exc:
            print(f"ERROR processing {raw_path}: {exc}", file=sys.stderr)
            errors += 1

    return 0 if errors == 0 else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
