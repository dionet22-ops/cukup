"""make_demo_bundle.py — Pre-generate API responses for the demo household (offline demo).

Usage (from the repository root):
    uv run --project backend python scripts/make_demo_bundle.py

Runs the FastAPI app in-process (no server), sends a fixed list of demo requests and writes
`frontend/public/demo-bundle/`:
    index.json   key -> {file, status[, request]}  (`request` is left out of the single-slot
                 schedule variants to keep the index small; the key already holds the request)
    <hash>.json  the response bytes, unchanged (canonical JSON from the API)

Keys follow `frontend/src/lib/canonical.ts`:
    "<METHOD> <path>"                      (no body)
    "<METHOD> <path> <canonical body>"     (canonical = sorted keys, no whitespace, ASCII)
GET query strings are sorted by key.

Shopping lists are emitted per week for three variants: `accepted_swaps` omitted, `[]` (no swap
accepted) and every swap action id of the plan (sorted). The offline demo can only answer
combinations present in the bundle. With a single swap in the plan these cover all cases; if a
plan holds more than one swap, accepting a subset needs single-swap variants (one request per
swap id, and per combination the UI allows) added here before regenerating. Dishes in plan slots, swap changes and swap candidates carry `display_name_id` / `display_name_en`
(from the Engine; the script only checks they are present). Every number in the bundle is engine output; nothing is
computed here. The demo household is fictional.
"""

from __future__ import annotations

import hashlib
import json
import shutil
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

class BundleError(RuntimeError):
    """A demo request failed; `step` is the request key that failed."""

    def __init__(self, step: str, message: str) -> None:
        super().__init__(message)
        self.step = step


# Highest portions value of the dish detail requests held in the bundle.
DETAIL_PORTIONS_MAX = 20  # equals MAX_PORTIONS in frontend/src/state/schedule.ts: every UI value is bundled

# Fictional wishlist item used by the Tunda Dulu demo screen (price typed by the demo user).
DEMO_WISH_ITEMS = [{"id": "demo-stroller", "price": 3_500_000}]


def request_key(method: str, path: str, body: Any = None) -> str:
    """Bundle lookup key (must match `keyFor` in frontend/src/lib/canonical.ts)."""
    if body is None:
        return f"{method} {path}"
    return f"{method} {path} {canonical_json(body)}"


MIN_PORTIONS = 1  # equals MIN_PORTIONS in frontend/src/state/schedule.ts
MEAL_ORDER = ("pagi", "siang", "malam")  # equals MEALS in frontend/src/state/schedule.ts


def _sorted_slots(slots: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Same order as `sortSlots` in the frontend: by date, then meal order."""
    return sorted(slots, key=lambda s: (s["date"], MEAL_ORDER.index(s["meal"])))


def single_slot_variants(
    schedule: list[dict[str, Any]], recipe_ids: list[str]
) -> list[list[dict[str, Any]]]:
    """Every schedule that differs from `schedule` in exactly one slot.

    Per slot: the dish changed to each other dish in `recipe_ids` (what the dish picker offers),
    at the slot's current portions, and the portions changed by +1 and -1 where the value stays
    within MIN_PORTIONS..DETAIL_PORTIONS_MAX. Slots keep the frontend's draft order.

    Then, for every empty (date, meal) of the schedule's week (its distinct dates x MEAL_ORDER),
    one variant per dish with that slot added at MIN_PORTIONS: what "Pilih menu" on an empty slot
    sends (`choose` in Dapur.tsx uses 1 portion when the slot is empty).
    """
    variants: list[list[dict[str, Any]]] = []
    for index, slot in enumerate(schedule):
        changes: list[dict[str, Any]] = [
            {**slot, "recipe_id": other} for other in recipe_ids if other != slot["recipe_id"]
        ]
        for portions in (slot["portions"] + 1, slot["portions"] - 1):
            if MIN_PORTIONS <= portions <= DETAIL_PORTIONS_MAX:
                changes.append({**slot, "portions": portions})
        for changed in changes:
            slots = [dict(s) for s in schedule]
            slots[index] = changed
            variants.append(_sorted_slots(slots))
    filled = {(s["date"], s["meal"]) for s in schedule}
    for date in sorted({s["date"] for s in schedule}):
        for meal in MEAL_ORDER:
            if (date, meal) in filled:
                continue
            for recipe_id in recipe_ids:
                added = {"date": date, "meal": meal, "recipe_id": recipe_id, "portions": MIN_PORTIONS}
                variants.append(_sorted_slots([dict(s) for s in schedule] + [added]))
    return variants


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
        BundleError: If any demo request fails (a RuntimeError naming the failing step). Nothing
            is written to `out_dir` in that case.
    """
    client = TestClient(app)
    entries: dict[str, dict[str, Any]] = {}
    files: dict[str, bytes] = {}

    def send(
        method: str,
        path: str,
        body: Any = None,
        keep_request: bool = True,
        allow_missing_price: bool = False,
    ) -> Any:
        """Store the response; returns its JSON, or None for a stored 409 `missing_price`.

        With `allow_missing_price`, the Engine's real HTTP 409 `missing_price` answer is stored
        (status 409) so the offline UI shows the honest "Estimasi belum lengkap" state instead
        of the offline message. Any other non-200 answer fails the build.
        """
        key = request_key(method, path, body)
        if key in entries:
            if entries[key]["status"] != 200:
                return None
            return json.loads(files[entries[key]["file"]])
        try:
            response = client.get(path) if method == "GET" else client.post(path, json=body)
        except Exception as error:  # noqa: BLE001 - name the failing step
            raise BundleError(key[:200], f"{type(error).__name__}: {error}") from error
        status = response.status_code
        missing = (
            allow_missing_price
            and status == 409
            and response.json().get("detail", {}).get("code") == "missing_price"
        )
        if status != 200 and not missing:
            raise BundleError(key[:200], f"HTTP {status} {response.text}")
        name = hashlib.sha256(key.encode("utf-8")).hexdigest()[:16] + ".json"
        files[name] = response.content
        entries[key] = {"file": name, "status": status}
        if keep_request:
            entries[key]["request"] = {"method": method, "path": path, "body": body}
        return None if missing else response.json()

    all_recipe_ids = [r["id"] for r in send("GET", f"{API}/recipes")["recipes"]]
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
    # Buku Resep grid (spec buku-resep): every recipe in `GET /recipes` order. Unpriced dishes
    # come back in `unpriced`, so this request always succeeds.
    send(
        "POST",
        f"{API}/dishes/ranking",
        {
            "household": household,
            "recipe_ids": all_recipe_ids,
            "province": province,
            "period_prev": period_prev,
            "period_now": period_now,
            "user_overrides": overrides,
        },
    )

    # Dish detail answers for every recipe (favourites first, then the rest). A dish the Engine
    # refuses with `missing_price` keeps that real 409 answer in the bundle.
    detail_recipe_ids = favorites + [r for r in all_recipe_ids if r not in favorites]
    deltas: dict[str, Any] = {}
    delta_responses: dict[str, Any] = {}
    swaps: dict[str, list[dict[str, Any]]] = {}
    for recipe_id in detail_recipe_ids:
        delta_response = send(
            "POST",
            f"{API}/dishes/{recipe_id}/delta",
            {
                "household": household,
                "province": province,
                "period_prev": period_prev,
                "period_now": period_now,
                "user_overrides": overrides,
            },
            allow_missing_price=True,
        )
        swap_response = send(
            "POST",
            f"{API}/swaps/evaluate",
            {
                "household": household,
                "recipe_id": recipe_id,
                "province": province,
                "period": period_now,
                "user_overrides": overrides,
            },
            allow_missing_price=True,
        )
        swaps[recipe_id] = swap_response["swaps"] if swap_response is not None else []
        if delta_response is None:
            continue
        delta_responses[recipe_id] = delta_response
        deltas[recipe_id] = delta_response["delta"]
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
    # Batch C (money-first R1.3): dishes carry display names after swaps; fail loudly if absent.
    for row in [*plan["slots"], *(c for c in plan["changes"] if c["kind"] == "swap")]:
        if not (row.get("display_name_id") and row.get("display_name_en")):
            raise BundleError("POST /plan", "plan slot/change is missing display_name_id/en")
    for recipe_id, rows in swaps.items():
        for swap in rows:
            if not (swap.get("display_name_id") and swap.get("display_name_en")):
                raise BundleError(
                    f"POST swaps/evaluate {recipe_id}", "swap is missing display_name_id/en"
                )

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
        # Cooking_Budget_Balance card (MetricCards.CookingBudgetCard -> postBudgetImpact).
        send(
            "POST",
            f"{API}/budget/impact",
            {"plan_total": spend, "food_envelope": demo["lauk_sayur_envelope"]},
        )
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

    # superapp-v1 task 2.9: the demo Saved_Schedule (fictional, 7 days) and the demo Kitchen_Budget.
    # Request bodies match frontend/src/lib/api.ts (`scheduleCostBody`, `scheduleNeedsBody`,
    # `postBudgetRemaining`) so the static demo build finds them by canonical key.
    demo_schedule = demo["demo_schedule"]
    schedule_common = {
        "household": household,
        "province": province,
        "period": period_now,
        "user_overrides": overrides,
    }
    send("POST", f"{API}/schedule/cost", {**schedule_common, "slots": demo_schedule})
    send("POST", f"{API}/schedule/needs", {**schedule_common, "slots": demo_schedule})
    # The demo budget has no purchases recorded: no spend.
    send(
        "POST",
        f"{API}/budget/remaining",
        {"budget": demo["demo_kitchen_budget"]["amount_rp"], "purchases": []},
    )
    # Each demo dish as one slot (first demo schedule date, "siang"). This is exactly what the dish
    # detail screen sends (`DETAIL_SLOT_DATE`/`DETAIL_SLOT_MEAL` in DishIngredients.tsx), now with
    # per-ingredient lines. Portions 1..DETAIL_PORTIONS_MAX (multiples of the family meal; the demo schedule uses 1): the
    # portions control in demo mode can only answer these, other values show the OfflineMiss message.
    for recipe_id in detail_recipe_ids:
        for portions in range(1, DETAIL_PORTIONS_MAX + 1):
            one_slot = [
                {
                    "date": demo_schedule[0]["date"],
                    "meal": "siang",
                    "recipe_id": recipe_id,
                    "portions": portions,
                }
            ]
            send("POST", f"{API}/schedule/cost", {**schedule_common, "slots": one_slot})

    # Single-slot edits of the demo Saved_Schedule (offline "Ganti menu" + "Simpan jadwal" flow).
    # For each edit the frontend sends three requests: the draft impact (`/schedule/cost` of the
    # draft with the saved schedule as `compare_to`, DraftBar), then after "Simpan jadwal" the cost
    # of the new saved schedule (Dapur/Beranda numbers) and its needs list (`/schedule/needs`).
    # Two or more unsaved edits are not bundled; the demo shows the honest offline message.
    recipe_ids = [r["id"] for r in send("GET", f"{API}/recipes")["recipes"]]
    for variant in single_slot_variants(demo_schedule, recipe_ids):
        send(
            "POST",
            f"{API}/schedule/cost",
            {**schedule_common, "slots": variant, "compare_to": demo_schedule},
            keep_request=False,
        )
        send("POST", f"{API}/schedule/cost", {**schedule_common, "slots": variant}, False)
        send("POST", f"{API}/schedule/needs", {**schedule_common, "slots": variant}, False)

    index = {
        "version": 1,
        "price_snapshot_prev": demo["demo_snapshot_prev"],
        "price_snapshot_now": demo["demo_snapshot_now"],
        "entries": entries,
    }

    index_bytes = (json.dumps(index, sort_keys=True, indent=1, ensure_ascii=True) + "\n").encode(
        "utf-8"
    )
    _publish(out_dir, files, index_bytes)
    return index


def _publish(out_dir: Path, files: dict[str, bytes], index_bytes: bytes) -> None:
    """Write the bundle to a temporary sibling directory, then replace `out_dir`.

    `out_dir` is only touched after every file was written; if the swap fails the previous
    bundle is restored.
    """
    out_dir.parent.mkdir(parents=True, exist_ok=True)
    tmp_dir = out_dir.parent / f".{out_dir.name}.tmp"
    backup_dir = out_dir.parent / f".{out_dir.name}.old"
    for leftover in (tmp_dir, backup_dir):
        if leftover.exists():
            shutil.rmtree(leftover)
    tmp_dir.mkdir()
    try:
        for name, content in sorted(files.items()):
            (tmp_dir / name).write_bytes(content)
        (tmp_dir / "index.json").write_bytes(index_bytes)
        had_previous = out_dir.exists()
        if had_previous:
            out_dir.rename(backup_dir)
        try:
            tmp_dir.rename(out_dir)
        except OSError:
            if had_previous:
                backup_dir.rename(out_dir)
            raise
        if had_previous:
            shutil.rmtree(backup_dir)
    finally:
        if tmp_dir.exists():
            shutil.rmtree(tmp_dir)


def main() -> int:
    try:
        index = build_bundle()
    except BundleError as error:
        print(f"demo bundle FAILED at step: {error.step}\n  {error}", file=sys.stderr)
        print(f"committed bundle left unchanged: {OUT_DIR}", file=sys.stderr)
        return 1
    except Exception as error:  # noqa: BLE001 - report any failure with its step, exit non-zero
        print(f"demo bundle FAILED: {type(error).__name__}: {error}", file=sys.stderr)
        print(f"committed bundle left unchanged: {OUT_DIR}", file=sys.stderr)
        return 1
    print(f"demo bundle: {len(index['entries'])} responses written to {OUT_DIR}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
