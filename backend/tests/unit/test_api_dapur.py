"""API tests for the dapur-app backend additions (task 7).

Pinned data: nasional 2026-10 and 2026-11, demo household (2 adults + 2 children), five fully
priced favorites, 30 days x 2 slots, max 3 per week, rice 150 g, lauk & sayur envelope 1.300.000.
Hand-checked arithmetic is in the module tests (test_dompet, test_tunda, test_planner_baseline).
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

SARI = {"adults": 2, "children": 2, "child_factor_permille": 500}
FAVORITES = [
    "telur_balado",
    "ayam_goreng_bumbu_kuning",
    "sambal_goreng_ayam",
    "sayur_lodeh",
    "sayur_asam",
]
PLAN = {
    "household": SARI,
    "province": "nasional",
    "period": "2026-11",
    "favorite_recipe_ids": FAVORITES,
    "days": 30,
    "slots_per_day": 2,
    "max_per_week": 3,
    "budget": 1_300_000,
    "staples": [{"commodity_id": "beras_medium_1", "qty_base_per_portion_per_day": 150}],
}
RANKING = {
    "household": SARI,
    "recipe_ids": FAVORITES,
    "province": "nasional",
    "period_prev": "2026-10",
    "period_now": "2026-11",
}


def _post(path: str, body: dict, status: int = 200) -> dict:
    response = client.post(f"/api/v1{path}", json=body)
    assert response.status_code == status, response.text
    return response.json()


# --------------------------------------------------------------------------- commodities


def test_commodities_sorted_with_units() -> None:
    rows = client.get("/api/v1/commodities").json()["commodities"]
    assert [r["id"] for r in rows] == sorted(r["id"] for r in rows)
    by_id = {r["id"]: r for r in rows}
    assert by_id["kecap_manis"]["base_unit"] == "ml"
    assert by_id["telur_ayam_ras"]["name_id"] == "Telur Ayam Ras"
    assert set(rows[0]) == {"id", "name_id", "name_en", "base_unit"}


def test_recipes_list_their_commodities() -> None:
    recipes = {r["id"]: r for r in client.get("/api/v1/recipes").json()["recipes"]}
    assert "kecap_manis" in recipes["tumis_kangkung"]["commodity_ids"]
    assert recipes["telur_balado"]["commodity_ids"] == sorted(recipes["telur_balado"]["commodity_ids"])


# --------------------------------------------------------------------------- ranking


def test_ranking_demo_order_and_values() -> None:
    data = _post("/dishes/ranking", RANKING)
    rows = data["ranked"]
    assert [r["recipe_id"] for r in rows] == [
        "telur_balado",
        "sambal_goreng_ayam",
        "sayur_asam",
        "sayur_lodeh",
        "ayam_goreng_bumbu_kuning",
    ]
    assert [(r["cost_prev"], r["cost_now"], r["delta_rupiah"], r["delta_bps"]) for r in rows] == [
        (13971, 14821, 850, 608),
        (27015, 27724, 709, 262),
        (10269, 10467, 198, 193),
        (18389, 18421, 32, 17),
        (24908, 24826, -82, -33),
    ]
    assert rows[0]["top_driver_commodity_id"] == "cabai_merah_keriting"
    assert data["unpriced"] == []
    assert data["currency"] == "IDR"
    assert data["price_snapshot_id"] == "nasional:2026-11:d85ed97f"
    assert data["price_snapshot_id_prev"] == "nasional:2026-10:0e2e236f"


def test_ranking_reports_unpriced_dishes_without_failing() -> None:
    body = {**RANKING, "recipe_ids": ["telur_balado", "tumis_kangkung", "tempe_orek"]}
    data = _post("/dishes/ranking", body)
    assert [r["recipe_id"] for r in data["ranked"]] == ["telur_balado"]
    assert [(u["recipe_id"], u["commodity_ids"]) for u in data["unpriced"]] == [
        ("tumis_kangkung", ["kecap_manis"]),
        ("tempe_orek", ["kecap_manis"]),
    ]


def test_ranking_user_override_prices_the_dish() -> None:
    body = {
        **RANKING,
        "recipe_ids": ["tumis_kangkung"],
        "user_overrides": {"kecap_manis": 12000},
    }
    data = _post("/dishes/ranking", body)
    assert data["unpriced"] == []
    assert [r["recipe_id"] for r in data["ranked"]] == ["tumis_kangkung"]


def test_ranking_invalid_requests_are_422() -> None:
    assert client.post("/api/v1/dishes/ranking", json={**RANKING, "recipe_ids": ["nope"]}).status_code == 422
    assert client.post("/api/v1/dishes/ranking", json={**RANKING, "recipe_ids": ["sayur_asam", "sayur_asam"]}).status_code == 422
    assert client.post("/api/v1/dishes/ranking", json={**RANKING, "recipe_ids": []}).status_code == 422


def test_delta_accepts_user_override_for_unpriced_dish() -> None:
    body = {
        "household": SARI,
        "province": "nasional",
        "period_prev": "2026-10",
        "period_now": "2026-11",
        "user_overrides": {"kecap_manis": 12000},
    }
    assert client.post("/api/v1/dishes/tumis_kangkung/delta", json=body).status_code == 200


# --------------------------------------------------------------------------- plan details


def test_plan_exposes_baseline_total_and_change_details() -> None:
    plan = _post("/plan", PLAN)["plan"]
    assert (plan["budget"], plan["baseline_total"], plan["total"], plan["feasible"]) == (
        1_300_000,
        1_391_358,
        1_242_402,
        True,
    )
    (change,) = plan["changes"]
    assert (change["recipe_id"], change["from_commodity"], change["to_commodity"]) == (
        "ayam_goreng_bumbu_kuning",
        "daging_ayam_ras",
        "tempe",
    )
    assert change["rule_id"] == "swap_ayam_to_tempe_plant"
    assert plan["total"] == plan["baseline_total"] - change["savings"]


# --------------------------------------------------------------------------- swap monthly impact


def test_swap_monthly_impact_matches_plan_change() -> None:
    body = {"plan": PLAN, "recipe_id": "ayam_goreng_bumbu_kuning", "rule_id": "swap_ayam_to_tempe_plant"}
    data = _post("/swaps/monthly-impact", body)
    assert data["occurrences"] > 0
    assert data["savings_per_meal"] == data["cost_before"] - data["cost_after"] > 0
    assert data["monthly_savings"] == data["savings_per_meal"] * data["occurrences"] == 148_956
    assert data["currency"] == "IDR"
    assert data["price_snapshot_id"] == "nasional:2026-11:d85ed97f"


def test_swap_monthly_impact_rejects_unknown_or_inapplicable_rule() -> None:
    unknown = {"plan": PLAN, "recipe_id": "telur_balado", "rule_id": "nope"}
    assert client.post("/api/v1/swaps/monthly-impact", json=unknown).status_code == 422
    inapplicable = {"plan": PLAN, "recipe_id": "telur_balado", "rule_id": "swap_sapi1_to_sapi2"}
    assert client.post("/api/v1/swaps/monthly-impact", json=inapplicable).status_code == 422
    bad_recipe = {"plan": PLAN, "recipe_id": "nope", "rule_id": "swap_ayam_to_tempe_plant"}
    assert client.post("/api/v1/swaps/monthly-impact", json=bad_recipe).status_code == 422


# --------------------------------------------------------------------------- dompet


BREATHING = {
    "income_low": 20_000_000,
    "income_high": 20_000_000,
    "installments_low": 4_000_000,
    "installments_high": 4_000_000,
    "food_budget": 3_000_000,
    "lauk_sayur_envelope": 1_300_000,
    "lauk_sayur_spend": 1_391_358,
}


def test_breathing_room_before_and_after() -> None:
    before = _post("/dompet/breathing-room", BREATHING)["breathing_room"]
    after = _post("/dompet/breathing-room", {**BREATHING, "lauk_sayur_spend": 1_242_402})["breathing_room"]
    assert (before["remaining"], before["over_by"], before["basis"]) == (12_908_642, 0, "exact")
    assert after["remaining"] == 13_057_598
    assert [(e["id"], e["amount"]) for e in before["envelopes"]] == [
        ("lauk_sayur", 1_391_358),
        ("makan_lainnya", 1_700_000),
    ]


def test_breathing_room_range_is_conservative() -> None:
    body = {**BREATHING, "income_low": 18_000_000, "income_high": 22_000_000, "installments_high": 4_500_000}
    result = _post("/dompet/breathing-room", body)["breathing_room"]
    assert (result["income"], result["fixed_installments"], result["basis"]) == (
        18_000_000,
        4_500_000,
        "conservative",
    )
    assert result["remaining"] == 18_000_000 - 4_500_000 - 3_091_358


def test_breathing_room_over_by_when_commitments_exceed_income() -> None:
    body = {**BREATHING, "income_low": 5_000_000, "income_high": 5_000_000}
    result = _post("/dompet/breathing-room", body)["breathing_room"]
    assert result["remaining"] == 5_000_000 - 4_000_000 - 3_091_358
    assert result["over_by"] == 3_091_358 + 4_000_000 - 5_000_000


@pytest.mark.parametrize(
    "patch",
    [
        {"lauk_sayur_envelope": 3_000_001},  # envelope larger than the food budget (engine error)
        {"income_low": 21_000_000},  # inverted range (engine error)
        {"income_low": -1},
        {"food_budget": "3000000"},
        {"unexpected": 1},
    ],
)
def test_breathing_room_invalid_is_422(patch: dict) -> None:
    assert client.post("/api/v1/dompet/breathing-room", json={**BREATHING, **patch}).status_code == 422


# --------------------------------------------------------------------------- tunda


def test_hours_of_work_in_request_order() -> None:
    body = {
        "monthly_income": 20_000_000,
        "work_hours_per_month": 173,
        "items": [{"id": "stroller", "price": 3_500_000}, {"id": "sepatu", "price": 1_000_000}],
    }
    data = _post("/tunda/hours-of-work", body)
    assert [r["id"] for r in data["results"]] == ["stroller", "sepatu"]
    stroller, sepatu = (r["hours"] for r in data["results"])
    assert (stroller["minutes"], stroller["hours_rounded"]) == (1817, 30)
    assert (sepatu["minutes"], sepatu["hours_rounded"]) == (519, 9)
    assert data["currency"] == "IDR"


@pytest.mark.parametrize(
    "patch",
    [
        {"monthly_income": 0},
        {"work_hours_per_month": 0},
        {"work_hours_per_month": 745},
        {"items": []},
        {"items": [{"id": "a", "price": 1}, {"id": "a", "price": 2}]},
        {"items": [{"id": "a", "price": -1}]},
        {"items": [{"id": "a", "price": 1.5}]},
    ],
)
def test_hours_of_work_invalid_is_422(patch: dict) -> None:
    body = {
        "monthly_income": 20_000_000,
        "work_hours_per_month": 173,
        "items": [{"id": "a", "price": 1_000}],
        **patch,
    }
    assert client.post("/api/v1/tunda/hours-of-work", json=body).status_code == 422


# --------------------------------------------------------------------------- provenance badges


def test_shopping_list_and_movers_carry_source_badges() -> None:
    lines = _post("/plan/shopping-list", {"plan": PLAN, "week_index": 0})["shopping_list"]["lines"]
    by_id = {line["commodity_id"]: line for line in lines}
    assert by_id["beras_medium_1"]["badge"] == "official"
    assert by_id["labu_siam"]["badge"] == "reference_estimate"
    movers = _post("/market/movers", {"plan": PLAN, "period_prev": "2026-10"})["market"]["movers"]
    assert movers and all(m["badge_now"] in {"official", "reference_estimate", "yours"} for m in movers)


# --------------------------------------------------------------------------- determinism


def test_new_endpoints_are_byte_deterministic() -> None:
    calls = [
        ("/dishes/ranking", RANKING),
        ("/dompet/breathing-room", BREATHING),
        (
            "/tunda/hours-of-work",
            {"monthly_income": 20_000_000, "work_hours_per_month": 173, "items": [{"id": "a", "price": 5}]},
        ),
        (
            "/swaps/monthly-impact",
            {"plan": PLAN, "recipe_id": "ayam_goreng_bumbu_kuning", "rule_id": "swap_ayam_to_tempe_plant"},
        ),
    ]
    for path, body in calls:
        first = client.post(f"/api/v1{path}", json=body).content
        second = client.post(f"/api/v1{path}", json=body).content
        assert first == second, path
