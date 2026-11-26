"""make_demo_bundle.py — Pre-generate API responses for the demo household (offline demo).

Usage (from the repository root):
    uv run --project backend python scripts/make_demo_bundle.py

Runs the FastAPI app in-process (no server), sends a fixed list of demo requests and writes
`frontend/public/demo-bundle/`:
    index.json   key -> {file, status, request}
    <hash>.json  the response bytes, unchanged (canonical JSON from the API)

Keys follow `frontend/src/lib/canonical.ts`:
    "<METHOD> <path>"                      (no body)
    "<METHOD> <path> <canonical body>"     (canonical = sorted keys, no whitespace, ASCII)
GET query strings are sorted by key.

Shopping lists are emitted per week for three variants: `accepted_swaps` omitted, `[]` (no swap
accepted) and every swap action id of the plan (sorted). The offline demo can only answer
combinations present in the bundle. With a single swap in the plan these cover all cases; if a
plan holds more than one swap, accepting a subset needs single-swap variants (one request per
swap id, and per combination the UI allows) added here before regenerating. Every number in the bundle is engine output; nothing is
computed here. The demo household is fictional.
"""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path
from typing import Any
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

from fastapi.testclient import TestClient  # noqa: E402

from app.engine.serialize import canonical_json  # noqa: E402
from app.main import app  # noqa: E402

OUT_DIR = ROOT / "frontend" / "public" / "demo-bundle"
API = "/api/v1"

# Fictional wishlist item used by the Tunda Dulu demo screen (price typed by the demo user).
DEMO_WISH_ITEMS = [{"id": "demo-stroller", "price": 3_500_000}]


def request_key(method: str, path: str, body: Any = None) -> str:
    """Bundle lookup key (must match `keyFor` in frontend/src/lib/canonical.ts)."""
    if body is None:
        return f"{method} {path}"
    return f"{method} {path} {canonical_json(body)}"


def with_query(path: str, params: dict[str, str]) -> str:
    return f"{path}?{urlencode(sorted(params.items()))}"


def explain_facts(
    delta: dict[str, Any],
    delta_response: dict[str, Any],
    commodities: list[dict[str, Any]],
    lang: str,
) -> dict[str, Any]:
    """Explain facts exactly as frontend/src/microapps/dapur/DetailHidangan.tsx builds them.

    The raw engine delta plus `recipe_name` and a `commodity_name` on every driver (display
    names in the request language; the commodity id when the catalogue has no entry).
    """
    names = {c["id"]: c[f"name_{lang}"] for c in commodities}
    return {
        **delta,
        "recipe_name": delta_response[f"recipe_name_{lang}"],
        "drivers": [
            {**d, "commodity_name": names.get(d["commodity_id"], d["commodity_id"])}
            for d in delta["drivers"]
        ],
    }


def build_bundle(out_dir: Path = OUT_DIR) -> dict[str, Any]:
    """Send the demo requests in-process and write the bundle to `out_dir`.

    Returns:
        The index document that was written.

    Raises:
        RuntimeError: If any demo request does not return HTTP 200.
    """
    client = TestClient(app)
    entries: dict[str, dict[str, Any]] = {}
    files: dict[str, bytes] = {}

    def send(method: str, path: str, body: Any = None) -> Any:
        key = request_key(method, path, body)
        if key in entries:
            return json.loads(files[entries[key]["file"]])
        response = client.get(path) if method == "GET" else client.post(path, json=body)
        if response.status_code != 200:
            raise RuntimeError(f"{key}: HTTP {response.status_code} {response.text}")
        name = hashlib.sha256(key.encode("utf-8")).hexdigest()[:16] + ".json"
        files[name] = response.content
        entries[key] = {
            "file": name,
            "status": 200,
            "request": {"method": method, "path": path, "body": body},
        }
        return response.json()

    send("GET", f"{API}/recipes")
    commodity_rows = send("GET", f"{API}/commodities")["commodities"]
    demo = send("GET", f"{API}/demo/household")["household"]

    province = demo["province"]
    period_prev = demo["demo_snapshot_prev"].split(":")[1]
    period_now = demo["demo_snapshot_now"].split(":")[1]
    favorites = demo["favorite_recipe_ids"]
    household = {
        "adults": demo["adults"],
        "children": demo["children"],
        "child_factor_permille": demo["child_factor_permille"],
    }
    overrides: dict[str, int] = {}

    send("GET", with_query(f"{API}/prices", {"province": province, "period": period_now}))
    send(
        "POST",
        f"{API}/dishes/ranking",
        {
            "household": household,
            "recipe_ids": favorites,
            "province": province,
            "period_prev": period_prev,
            "period_now": period_now,
            "user_overrides": overrides,
        },
    )

    deltas: dict[str, Any] = {}
    delta_responses: dict[str, Any] = {}
    swaps: dict[str, list[dict[str, Any]]] = {}
    for recipe_id in favorites:
        delta_responses[recipe_id] = send(
            "POST",
            f"{API}/dishes/{recipe_id}/delta",
            {
                "household": household,
                "province": province,
                "period_prev": period_prev,
                "period_now": period_now,
                "user_overrides": overrides,
            },
        )
        deltas[recipe_id] = delta_responses[recipe_id]["delta"]
        swaps[recipe_id] = send(
            "POST",
            f"{API}/swaps/evaluate",
            {
                "household": household,
                "recipe_id": recipe_id,
                "province": province,
                "period": period_now,
                "user_overrides": overrides,
            },
        )["swaps"]
        for lang in ("id", "en"):
            send(
                "POST",
                f"{API}/explain",
                {
                    "kind": "dish_delta",
                    "facts": explain_facts(
                        deltas[recipe_id], delta_responses[recipe_id], commodity_rows, lang
                    ),
                    "lang": lang,
                },
            )

    settings = demo["plan"]
    plan_body = {
        "household": household,
        "province": province,
        "period": period_now,
        "favorite_recipe_ids": favorites,
        "days": settings["days"],
        "slots_per_day": settings["slots_per_day"],
        "max_per_week": settings["max_per_week"],
        "budget": demo["lauk_sayur_envelope"],
        "staples": settings["staples"],
        "user_overrides": overrides,
    }
    plan = send("POST", f"{API}/plan", plan_body)["plan"]

    weeks = (settings["days"] + 6) // 7
    # Swap action ids of the plan, sorted: the same shape the frontend sends (acceptedSwapIds).
    swap_ids = sorted(c["action_id"] for c in plan["changes"] if c["kind"] == "swap")
    for week_index in range(weeks):
        week_body = {"plan": plan_body, "week_index": week_index}
        send("POST", f"{API}/plan/shopping-list", week_body)  # accepted_swaps omitted
        send("POST", f"{API}/plan/shopping-list", {**week_body, "accepted_swaps": []})
        send("POST", f"{API}/plan/shopping-list", {**week_body, "accepted_swaps": swap_ids})

    for recipe_id in favorites:
        for swap in swaps[recipe_id]:
            send(
                "POST",
                f"{API}/swaps/monthly-impact",
                {"plan": plan_body, "recipe_id": recipe_id, "rule_id": swap["rule_id"]},
            )

    send("POST", f"{API}/market/movers", {"plan": plan_body, "period_prev": period_prev})

    for spend in (plan["baseline_total"], plan["total"]):
        send(
            "POST",
            f"{API}/dompet/breathing-room",
            {
                "income_low": demo["income"]["low"],
                "income_high": demo["income"]["high"],
                "installments_low": demo["fixed_installments"]["low"],
                "installments_high": demo["fixed_installments"]["high"],
                "food_budget": demo["food_budget"],
                "lauk_sayur_envelope": demo["lauk_sayur_envelope"],
                "lauk_sayur_spend": spend,
            },
        )

    send(
        "POST",
        f"{API}/tunda/hours-of-work",
        {
            "monthly_income": demo["income"]["low"],
            "work_hours_per_month": demo["work_hours_per_month"],
            "items": DEMO_WISH_ITEMS,
        },
    )

    index = {
        "version": 1,
        "price_snapshot_prev": demo["demo_snapshot_prev"],
        "price_snapshot_now": demo["demo_snapshot_now"],
        "entries": entries,
    }

    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("*.json"):
        old.unlink()
    for name, content in sorted(files.items()):
        (out_dir / name).write_bytes(content)
    (out_dir / "index.json").write_bytes(
        (json.dumps(index, sort_keys=True, indent=1, ensure_ascii=True) + "\n").encode("utf-8")
    )
    return index


def main() -> int:
    index = build_bundle()
    print(f"demo bundle: {len(index['entries'])} responses written to {OUT_DIR}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
