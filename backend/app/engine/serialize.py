"""serialize.py — Canonical, byte-stable JSON for engine output (Req 9.1).

No I/O, no framework imports, no floats. Frozen dataclasses, tuples and lists become JSON
arrays/objects; object keys are sorted; no whitespace; ASCII-only output; floats are
rejected so a money path can never leak one into a response.
"""

from __future__ import annotations

import dataclasses
import json
from typing import Any

from app.engine.money import EngineValidationError


def to_plain(obj: Any) -> Any:
    """Convert engine output into plain JSON-compatible data.

    Args:
        obj: A frozen dataclass, tuple/list, dict with str keys, str, int, bool or None.

    Returns:
        The same data as dicts, lists, str, int, bool, None. Dict key order is preserved
        here; ordering is fixed by `canonical_json`.

    Raises:
        EngineValidationError: On float values or non-str dict keys.
    """
    if dataclasses.is_dataclass(obj) and not isinstance(obj, type):
        out_dc = {f.name: to_plain(getattr(obj, f.name)) for f in dataclasses.fields(obj)}
        # Computed properties a dataclass wants in its JSON (e.g. MonthPlan.total_savings).
        for prop in getattr(type(obj), "SERIALIZE_PROPERTIES", ()):
            out_dc[prop] = to_plain(getattr(obj, prop))
        return out_dc
    if isinstance(obj, dict):
        out: dict[str, Any] = {}
        for key, value in obj.items():
            if not isinstance(key, str):
                raise EngineValidationError(f"to_plain: dict key must be str, got {key!r}")
            out[key] = to_plain(value)
        return out
    if isinstance(obj, (list, tuple)):
        return [to_plain(v) for v in obj]
    if isinstance(obj, float):
        raise EngineValidationError(f"to_plain: floats are not allowed, got {obj!r}")
    if obj is None or isinstance(obj, (str, int, bool)):
        return obj
    raise EngineValidationError(f"to_plain: unsupported type {type(obj).__name__}")


def canonical_json(obj: Any) -> str:
    """Serialize engine output to canonical JSON.

    Args:
        obj: Anything accepted by `to_plain`.

    Returns:
        Compact JSON text with sorted keys; identical input always yields identical text.
    """
    return json.dumps(
        to_plain(obj), sort_keys=True, separators=(",", ":"), ensure_ascii=True
    )


def canonical_bytes(obj: Any) -> bytes:
    """Canonical JSON encoded as UTF-8 bytes (see `canonical_json`)."""
    return canonical_json(obj).encode("utf-8")
