"""superapp-v1 batch 1, item 1: demo schedule portions are multiples of the family meal.

The Engine multiplies the household factor by `portions`, so one slot with portions=1 must cost
exactly the dish's family cost from `/dishes/cost`. Demo slots must therefore use portions 1.
"""

from __future__ import annotations

import json
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app

ROOT = Path(__file__).resolve().parents[3]
client = TestClient(app)


def _demo() -> dict:
    return json.loads((ROOT / "data" / "seed" / "demo_household.json").read_text("utf-8"))


def test_demo_schedule_uses_one_family_portion_per_cook() -> None:
    assert {s["portions"] for s in _demo()["demo_schedule"]} == {1}


def test_demo_slot_cost_equals_dish_family_cost() -> None:
    demo = _demo()
    household = {
        "adults": demo["adults"],
        "children": demo["children"],
        "child_factor_permille": demo["child_factor_permille"],
    }
    period = demo["demo_snapshot_now"].split(":")[1]
    province = demo["province"]
    slots = demo["demo_schedule"]

    recipe_ids = sorted({s["recipe_id"] for s in slots})
    dishes = client.post(
        "/api/v1/dishes/cost",
        json={
            "household": household,
            "recipe_ids": recipe_ids,
            "province": province,
            "period": period,
            "user_overrides": {},
        },
    )
    assert dishes.status_code == 200, dishes.text
    family_cost = {d["recipe_id"]: d["total"] for d in dishes.json()["dishes"]}

    costed = client.post(
        "/api/v1/schedule/cost",
        json={
            "household": household,
            "province": province,
            "period": period,
            "user_overrides": {},
            "slots": slots,
        },
    )
    assert costed.status_code == 200, costed.text
    for slot in costed.json()["slots"]:
        assert slot["cost"] == family_cost[slot["recipe_id"]]
