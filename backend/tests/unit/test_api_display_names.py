"""API tests for display_name_id / display_name_en (spec money-first task 2, R1.3, R1.4).

Expected names always come from the engine's `display_name`; the API only looks them up.
"""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.db.seed import load_catalog
from app.engine.naming import display_name
from app.main import app

client = TestClient(app)
CAT = load_catalog()
RULES = {r.id: r for r in CAT.swap_rules}

SARI = {"adults": 2, "children": 2, "child_factor_permille": 500}
BASE = {"household": SARI, "province": "nasional", "period": "2026-11"}
PLAN = {
    **BASE,
    "favorite_recipe_ids": [
        "telur_balado",
        "ayam_goreng_bumbu_kuning",
        "sambal_goreng_ayam",
        "sayur_lodeh",
        "sayur_asam",
    ],
    "days": 30,
    "slots_per_day": 2,
    "max_per_week": 3,
    "budget": 3_000_000,
    "staples": [{"commodity_id": "beras_medium_1", "qty_base_per_portion_per_day": 150}],
}


def _post(path: str, body: dict, status: int = 200) -> dict:
    response = client.post(f"/api/v1{path}", json=body)
    assert response.status_code == status, response.text
    return response.json()


def _expected(recipe_id: str, rule_id: str | None) -> dict[str, str]:
    recipe = CAT.recipes[recipe_id]
    rules = [RULES[rule_id]] if rule_id else []
    return {
        "display_name_id": display_name(recipe, rules, "id", CAT.commodities),
        "display_name_en": display_name(recipe, rules, "en", CAT.commodities),
    }


def _names(row: dict) -> dict[str, str]:
    return {k: row[k] for k in ("display_name_id", "display_name_en")}


def test_swaps_evaluate_names_match_engine_per_rule() -> None:
    data = _post("/swaps/evaluate", {**BASE, "recipe_id": "telur_balado"})
    assert data["swaps"]
    for swap in data["swaps"]:
        assert _names(swap) == _expected("telur_balado", swap["rule_id"])
    keriting = next(s for s in data["swaps"] if s["rule_id"] == "swap_cabai_keriting_to_besar")
    # The swap does not touch the main ingredient (telur): the name stays the original.
    assert keriting["display_name_id"] == CAT.recipes["telur_balado"].name_id


def test_swaps_evaluate_main_ingredient_swap_renames_dish() -> None:
    data = _post("/swaps/evaluate", {**BASE, "recipe_id": "ayam_goreng_bumbu_kuning"})
    recipe = CAT.recipes["ayam_goreng_bumbu_kuning"]
    renamed = [s for s in data["swaps"] if s["from_commodity"] == recipe.main_commodity_id]
    for swap in data["swaps"]:
        assert _names(swap) == _expected(recipe.id, swap["rule_id"])
    for swap in renamed:
        assert swap["display_name_id"] != recipe.name_id
        assert "{main}" not in swap["display_name_id"]


def test_plan_slots_and_changes_carry_display_names() -> None:
    baseline = _post("/plan", PLAN)["plan"]["total"]
    month = _post("/plan", {**PLAN, "budget": baseline - 60_000})["plan"]
    assert month["slots"]
    for slot in month["slots"]:
        assert _names(slot) == _expected(slot["recipe_id"], slot["swap_rule_id"])
    swap_changes = [c for c in month["changes"] if c["kind"] == "swap"]
    for change in swap_changes:
        assert _names(change) == _expected(change["recipe_id"], change["rule_id"])
    for change in month["changes"]:
        if change["kind"] != "swap":
            assert "display_name_id" not in change


def test_plan_without_swaps_uses_original_names() -> None:
    month = _post("/plan", PLAN)["plan"]
    assert month["changes"] == []
    for slot in month["slots"]:
        recipe = CAT.recipes[slot["recipe_id"]]
        assert slot["display_name_id"] == recipe.name_id
        assert slot["display_name_en"] == recipe.name_en


def test_dish_cost_and_delta_carry_display_names() -> None:
    cost = _post("/dishes/cost", {**BASE, "recipe_ids": ["telur_balado", "sayur_asam"]})
    for dish in cost["dishes"]:
        assert _names(dish) == _expected(dish["recipe_id"], None)
    delta = _post(
        "/dishes/sayur_asam/delta",
        {
            "household": SARI,
            "province": "nasional",
            "period_prev": "2026-10",
            "period_now": "2026-11",
        },
    )
    assert _names(delta) == _expected("sayur_asam", None)


def test_schedule_cost_slots_carry_display_names() -> None:
    slots = [
        {"date": "2026-11-02", "meal": "siang", "recipe_id": "telur_balado", "portions": 1},
        {"date": "2026-11-03", "meal": "malam", "recipe_id": "sayur_asam", "portions": 2},
    ]
    data = _post("/schedule/cost", {**BASE, "slots": slots})
    assert data["slots"]
    for slot in data["slots"]:
        assert _names(slot) == _expected(slot["recipe_id"], None)
