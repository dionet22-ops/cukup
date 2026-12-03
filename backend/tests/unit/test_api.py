"""API tests (Task 15.2): routers, error mapping (422/409), provenance, determinism.

Uses the real seed data and pinned snapshots (nasional 2026-10 and 2026-11). Hand-checked
numbers are derived in comments from those files.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

SARI = {"adults": 2, "children": 2, "child_factor_permille": 500}

PLAN = {
    "household": SARI,
    "province": "nasional",
    "period": "2026-11",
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


# --------------------------------------------------------------------------- prices


def test_prices_with_provenance_and_missing() -> None:
    data = client.get("/api/v1/prices", params={"province": "nasional", "period": "2026-11"}).json()
    assert data["currency"] == "IDR"
    assert data["price_snapshot_id"] == "nasional:2026-11:d85ed97f"
    assert (data["province"], data["period"]) == ("nasional", "2026-11")
    by_id = {p["commodity_id"]: p for p in data["prices"]}
    assert by_id["telur_ayam_ras"]["price_per_ref_unit"] == 28900
    assert by_id["telur_ayam_ras"]["badge"] == "official"
    assert by_id["tempe"]["badge"] == "reference_estimate"
    assert by_id["tempe"]["price_per_ref_unit"] == 10389
    assert data["missing"] == ["daun_salam", "kecap_manis"]


@pytest.mark.parametrize(
    "params",
    [
        {"province": "nasional", "period": "2027-01"},  # no snapshot
        {"province": "nasional", "period": "2026-13"},  # bad month
        {"province": "../etc", "period": "2026-11"},  # path traversal attempt
        {"province": "nasional"},  # missing param
    ],
)
def test_prices_invalid_query_is_422(params: dict) -> None:
    assert client.get("/api/v1/prices", params=params).status_code == 422


def test_unknown_province_falls_back_to_national_snapshot() -> None:
    data = client.get("/api/v1/prices", params={"province": "banten", "period": "2026-11"}).json()
    assert data["province"] == "banten"
    assert data["price_snapshot_id"] == "nasional:2026-11:d85ed97f"


# --------------------------------------------------------------------------- dishes


def test_dish_cost_hand_checked() -> None:
    # telur_balado, factor 3000 (2 adults + 2 children x 500), snapshot 2026-11:
    # telur 28900*60 -> 5202, cabai keriting 99200*20 -> 5952,
    # bawang merah 43500*15 -> 1957.5 -> 1958,
    # bawang putih 40100*8 -> 962.4 -> 962, minyak 24900*10 -> 747   => 14821
    data = _post(
        "/dishes/cost",
        {
            "household": SARI,
            "recipe_ids": ["telur_balado"],
            "province": "nasional",
            "period": "2026-11",
        },
    )
    dish = data["dishes"][0]
    assert dish["total"] == 14821
    assert dish["portion_factor_permille"] == 3000
    assert dish["total"] == sum(line["cost"] for line in dish["lines"])
    assert {line["badge"] for line in dish["lines"]} == {"official"}
    assert data["price_snapshot_id"] == "nasional:2026-11:d85ed97f"


def test_dish_cost_missing_price_is_409_with_all_ids() -> None:
    body = {
        "household": SARI,
        "recipe_ids": ["tumis_kangkung"],
        "province": "nasional",
        "period": "2026-11",
    }
    response = client.post("/api/v1/dishes/cost", json=body)
    assert response.status_code == 409
    detail = response.json()["detail"]
    assert detail["code"] == "missing_price"
    assert detail["commodity_ids"] == ["kecap_manis"]


def test_user_override_resolves_missing_price_and_is_badged() -> None:
    body = {
        "household": SARI,
        "recipe_ids": ["tumis_kangkung"],
        "province": "nasional",
        "period": "2026-11",
        "user_overrides": {"kecap_manis": 12000},
    }
    lines = _post("/dishes/cost", body)["dishes"][0]["lines"]
    kecap = next(line for line in lines if line["commodity_id"] == "kecap_manis")
    assert (kecap["badge"], kecap["price_per_ref_unit"], kecap["source_tag"]) == (
        "yours",
        12000,
        "user_override",
    )


def test_dish_cost_unknown_recipe_is_422() -> None:
    body = {"household": SARI, "recipe_ids": ["nope"], "province": "nasional", "period": "2026-11"}
    assert client.post("/api/v1/dishes/cost", json=body).status_code == 422


def test_dish_delta_sayur_asam_hand_checked() -> None:
    # Per-line costs at factor 3000. Only prices that changed between snapshots matter:
    # bawang merah 1110 -> 1305 (+195), bawang putih 580 -> 602 (+22), gula 289 -> 297 (+8),
    # cabai rawit merah 1580 -> 1553 (-27). Reference-priced lines are equal in both months.
    # prev total 10269, now 10467, delta +198 => div_round_half_up(198*10000, 10269) = 193 bps.
    data = _post(
        "/dishes/sayur_asam/delta",
        {
            "household": SARI,
            "province": "nasional",
            "period_prev": "2026-10",
            "period_now": "2026-11",
        },
    )
    delta = data["delta"]
    assert (delta["cost_prev"], delta["cost_now"], delta["delta_rupiah"], delta["delta_bps"]) == (
        10269,
        10467,
        198,
        193,
    )
    assert [d["commodity_id"] for d in delta["drivers"][:4]] == [
        "bawang_merah",
        "cabai_rawit_merah",
        "bawang_putih",
        "gula_pasir_lokal",
    ]
    assert sum(d["contribution"] for d in delta["drivers"]) == 198
    assert data["price_snapshot_id"] == "nasional:2026-11:d85ed97f"
    assert data["price_snapshot_id_prev"] == "nasional:2026-10:0e2e236f"


def test_swaps_for_telur_balado() -> None:
    data = _post(
        "/swaps/evaluate",
        {
            "household": SARI,
            "recipe_id": "telur_balado",
            "province": "nasional",
            "period": "2026-11",
        },
    )
    swaps = data["swaps"]
    assert swaps, "keriting->besar and kemasan->curah should both save money"
    for swap in swaps:
        assert swap["savings"] > 0
        assert swap["savings"] == swap["cost_before"] - swap["cost_after"]
    assert [s["savings"] for s in swaps] == sorted((s["savings"] for s in swaps), reverse=True)
    assert "swap_cabai_keriting_to_besar" in {s["rule_id"] for s in swaps}


# --------------------------------------------------------------------------- plan


def test_plan_within_budget_has_no_changes() -> None:
    data = _post("/plan", PLAN)
    month = data["plan"]
    assert month["feasible"] is True
    assert month["changes"] == []
    assert len(month["slots"]) == 60
    assert month["total"] <= 3_000_000
    assert data["currency"] == "IDR"
    assert data["price_snapshot_id"] == "nasional:2026-11:d85ed97f"


def test_plan_tight_budget_applies_changes_and_is_prefix_monotone() -> None:
    baseline = _post("/plan", PLAN)["plan"]["total"]
    tight = _post("/plan", {**PLAN, "budget": baseline - 20_000})["plan"]
    tighter = _post("/plan", {**PLAN, "budget": baseline - 60_000})["plan"]
    assert tight["changes"] and tight["feasible"] and tight["total"] <= baseline - 20_000
    assert tighter["changes"][: len(tight["changes"])] == tight["changes"]
    assert len(tighter["changes"]) >= len(tight["changes"])


def test_plan_is_byte_deterministic() -> None:
    first = client.post("/api/v1/plan", json=PLAN).content
    second = client.post("/api/v1/plan", json=PLAN).content
    assert first == second


@pytest.mark.parametrize(
    "patch",
    [
        {"budget": "3000000"},
        {"budget": 3000000.0},
        {"budget": -1},
        {"days": 0},
        {"slots_per_day": 0},
        {"favorite_recipe_ids": []},
        {"unexpected": 1},
        {"household": {"adults": 0, "children": 0}},
        {"period": "2026-1"},
    ],
)
def test_plan_invalid_body_is_422(patch: dict) -> None:
    response = client.post("/api/v1/plan", json={**PLAN, **patch})
    assert response.status_code == 422
    assert response.json()["detail"]


def test_plan_unknown_recipe_and_unknown_staple_are_422() -> None:
    assert (
        client.post("/api/v1/plan", json={**PLAN, "favorite_recipe_ids": ["x"]}).status_code == 422
    )
    bad_staple = {**PLAN, "staples": [{"commodity_id": "nope", "qty_base_per_portion_per_day": 1}]}
    assert client.post("/api/v1/plan", json=bad_staple).status_code == 422


def test_plan_with_unpriced_recipe_is_409() -> None:
    body = {**PLAN, "favorite_recipe_ids": ["tumis_kangkung", "tempe_orek"]}
    response = client.post("/api/v1/plan", json=body)
    assert response.status_code == 409
    assert response.json()["detail"]["commodity_ids"] == ["kecap_manis"]


# --------------------------------------------------------------------------- shopping list


def test_shopping_list_week_reconciles() -> None:
    data = _post("/plan/shopping-list", {"plan": PLAN, "week_index": 0})
    shop = data["shopping_list"]
    assert data["days_in_week"] == 7
    assert shop["total"] == sum(line["cost"] for line in shop["lines"])
    ids = [line["commodity_id"] for line in shop["lines"]]
    assert ids == sorted(ids)
    rice = next(line for line in shop["lines"] if line["commodity_id"] == "beras_medium_1")
    assert rice["total_qty_base"] == 150 * 7


def test_shopping_list_last_partial_week_and_out_of_range() -> None:
    last = _post("/plan/shopping-list", {"plan": PLAN, "week_index": 4})
    assert last["days_in_week"] == 2
    rice = next(
        ln for ln in last["shopping_list"]["lines"] if ln["commodity_id"] == "beras_medium_1"
    )
    assert rice["total_qty_base"] == 150 * 2
    assert (
        client.post("/api/v1/plan/shopping-list", json={"plan": PLAN, "week_index": 5}).status_code
        == 422
    )


# --------------------------------------------------------------------------- market movers


def test_market_movers_sorted_and_reconciled() -> None:
    data = _post("/market/movers", {"plan": PLAN, "period_prev": "2026-10"})
    market = data["market"]
    assert market["snapshot_prev_id"] == "nasional:2026-10:0e2e236f"
    assert market["snapshot_now_id"] == "nasional:2026-11:d85ed97f"
    keys = [(-abs(m["impact"]), m["commodity_id"]) for m in market["movers"]]
    assert keys == sorted(keys)
    assert market["total_impact"] == sum(m["impact"] for m in market["movers"])
    assert market["missing"] == []
    rawit = next(m for m in market["movers"] if m["commodity_id"] == "cabai_rawit_merah")
    assert rawit["delta_rupiah"] == 103500 - 105300 and rawit["impact"] < 0


def test_market_movers_missing_previous_snapshot_is_422() -> None:
    assert (
        client.post(
            "/api/v1/market/movers", json={"plan": PLAN, "period_prev": "2026-09"}
        ).status_code
        == 422
    )


# --------------------------------------------------------------------------- budget / explain


def test_budget_impact_endpoint() -> None:
    data = _post("/budget/impact", {"plan_total": 3_250_000, "food_envelope": 3_000_000})
    assert data["impact"] == {
        "plan_total": 3_250_000,
        "food_envelope": 3_000_000,
        "remaining": -250_000,
        "over_by": 250_000,
    }
    assert data["currency"] == "IDR"


@pytest.mark.parametrize(
    "body",
    [
        {"plan_total": -1, "food_envelope": 1},
        {"plan_total": "1", "food_envelope": 1},
        {"plan_total": 1},
    ],
)
def test_budget_impact_invalid_is_422(body: dict) -> None:
    assert client.post("/api/v1/budget/impact", json=body).status_code == 422


def test_explain_budget_impact_uses_template() -> None:
    impact = _post("/budget/impact", {"plan_total": 2_400_000, "food_envelope": 3_000_000})[
        "impact"
    ]
    data = _post("/explain", {"kind": "budget_impact", "facts": impact, "lang": "id"})
    assert data["provider"] == "template"
    assert "Rp 600.000" in data["text"]


def test_explain_dish_delta_from_engine_output() -> None:
    delta = _post(
        "/dishes/sayur_asam/delta",
        {
            "household": SARI,
            "province": "nasional",
            "period_prev": "2026-10",
            "period_now": "2026-11",
        },
    )["delta"]
    data = _post("/explain", {"kind": "dish_delta", "facts": delta, "lang": "en"})
    assert "Rp 10.467" in data["text"] and "1.93%" in data["text"]


def test_explain_invalid_requests_are_422() -> None:
    assert client.post("/api/v1/explain", json={"kind": "nope", "facts": {}}).status_code == 422
    assert client.post("/api/v1/explain", json={"kind": "plan", "facts": {}}).status_code == 422


# --------------------------------------------------------------------------- reference data


def test_recipes_and_demo_household() -> None:
    recipes = client.get("/api/v1/recipes").json()["recipes"]
    assert [r["id"] for r in recipes] == sorted(r["id"] for r in recipes)
    demo = client.get("/api/v1/demo/household").json()["household"]
    assert demo["demo_snapshot_prev"] == "nasional:2026-10:0e2e236f"
    assert set(demo["favorite_recipe_ids"]) <= {r["id"] for r in recipes}
    assert demo["province"] == "nasional"
