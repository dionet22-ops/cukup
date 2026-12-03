"""API tests for the polish-v2 fields.

Spec task: polish-v2 2.5. Requirements 1.12, 2.2, 2.3, 8.10.
Fictional fixtures only (household and budgets are invented).
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.engine.money import div_round_half_up
from app.main import app

client = TestClient(app)

HOUSEHOLD = {"adults": 2, "children": 1, "child_factor_permille": 500}
PLAN = {
    "household": HOUSEHOLD,
    "province": "nasional",
    "period": "2026-11",
    "favorite_recipe_ids": ["telur_balado", "sayur_asam"],
    "days": 14,
    "slots_per_day": 1,
    "max_per_week": 3,
    "budget": 900_000,
    "staples": [{"commodity_id": "beras_medium_1", "qty_base_per_portion_per_day": 150}],
}
BREATHING = {
    "income_low": 12_000_000,
    "income_high": 12_000_000,
    "installments_low": 2_000_000,
    "installments_high": 2_000_000,
    "food_budget": 2_500_000,
    "lauk_sayur_envelope": 900_000,
    "lauk_sayur_spend": 850_000,
}


def _post(path: str, body: dict, status: int = 200) -> dict:
    response = client.post(f"/api/v1{path}", json=body)
    assert response.status_code == status, response.text
    return response.json()


# ------------------------------------------------------------------ metric discriminators


def test_budget_impact_metric_is_cooking_budget_balance() -> None:
    data = _post("/budget/impact", {"plan_total": 850_000, "food_envelope": 900_000})
    assert data["metric"] == "cooking_budget_balance"
    assert data["impact"]["remaining"] == 50_000


def test_breathing_room_metric_is_household_balance() -> None:
    data = _post("/dompet/breathing-room", BREATHING)
    assert data["metric"] == "household_balance"
    assert data["breathing_room"]["remaining"] == 12_000_000 - 2_000_000 - 2_500_000 + (
        900_000 - 850_000
    )


def test_two_balances_are_distinct_values_for_same_inputs() -> None:
    cooking = _post("/budget/impact", {"plan_total": 850_000, "food_envelope": 900_000})
    household = _post("/dompet/breathing-room", BREATHING)
    assert cooking["metric"] != household["metric"]
    assert cooking["impact"]["remaining"] != household["breathing_room"]["remaining"]


# ------------------------------------------------------------------ qty_family_base


def test_shopping_list_lines_carry_integer_qty_family_base() -> None:
    lines = _post("/plan/shopping-list", {"plan": PLAN, "week_index": 0})["shopping_list"]["lines"]
    assert lines
    for line in lines:
        assert isinstance(line["qty_family_base"], int)
        assert isinstance(line["total_qty_base"], int)
        assert line["qty_family_base"] >= 0


def test_qty_family_base_follows_portion_factor() -> None:
    # 2 adults + 1 child at 500 permille = 2500 permille.
    lines = _post("/plan/shopping-list", {"plan": PLAN, "week_index": 0})["shopping_list"]["lines"]
    for line in lines:
        assert line["qty_family_base"] == div_round_half_up(line["total_qty_base"] * 2500, 1000)
    rice = next(ln for ln in lines if ln["commodity_id"] == "beras_medium_1")
    assert rice["total_qty_base"] == 150 * 7  # one adult, seven days
    assert rice["qty_family_base"] == 150 * 7 * 2500 // 1000


# ------------------------------------------------------------------ negative inputs -> 422


def test_negative_portion_factor_is_422() -> None:
    plan = {**PLAN, "household": {**HOUSEHOLD, "child_factor_permille": -1}}
    assert (
        client.post("/api/v1/plan/shopping-list", json={"plan": plan, "week_index": 0}).status_code
        == 422
    )


def test_negative_staple_quantity_is_422() -> None:
    staples = [{"commodity_id": "beras_medium_1", "qty_base_per_portion_per_day": -1}]
    plan = {**PLAN, "staples": staples}
    assert (
        client.post("/api/v1/plan/shopping-list", json={"plan": plan, "week_index": 0}).status_code
        == 422
    )


# ------------------------------------------------------------------ currency and snapshot id


@pytest.mark.parametrize(
    ("path", "body"),
    [
        ("/plan", PLAN),
        ("/plan/shopping-list", {"plan": PLAN, "week_index": 0}),
        ("/market/movers", {"plan": PLAN, "period_prev": "2026-10"}),
        (
            "/dishes/ranking",
            {
                "household": HOUSEHOLD,
                "recipe_ids": ["telur_balado", "sayur_asam"],
                "province": "nasional",
                "period_prev": "2026-10",
                "period_now": "2026-11",
            },
        ),
    ],
)
def test_snapshot_based_money_responses_carry_currency_and_snapshot_id(
    path: str, body: dict
) -> None:
    data = _post(path, body)
    assert data["currency"] == "IDR"
    assert isinstance(data["price_snapshot_id"], str)
    assert data["price_snapshot_id"].startswith("nasional:2026-11:")


@pytest.mark.parametrize(
    ("path", "body"),
    [
        ("/budget/impact", {"plan_total": 850_000, "food_envelope": 900_000}),
        ("/dompet/breathing-room", BREATHING),
        (
            "/tunda/hours-of-work",
            {
                "monthly_income": 12_000_000,
                "work_hours_per_month": 173,
                "items": [{"id": "a", "price": 500_000}],
            },
        ),
    ],
)
def test_caller_input_money_responses_carry_currency(path: str, body: dict) -> None:
    assert _post(path, body)["currency"] == "IDR"
