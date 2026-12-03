"""The demo story end to end through the HTTP API (engine task 16.2, extended by dapur-app 8.4).

onboarding -> cost change per dish -> cost drivers -> swaps -> plan against the lauk & sayur
envelope (needs one change) -> weekly shopping list -> market movers -> budget impact -> Dompet
Breathing Room before/after -> Tunda Dulu hours of work -> explain.

All figures are engine output on the pinned snapshots (nasional 2026-10 and 2026-11); they are
the authoritative demo numbers, not the illustrative pitch figures (Req 13.4).
"""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.explain.guard import check
from app.main import app

client = TestClient(app)


def _run_flow() -> tuple[dict, list[bytes]]:
    raw: list[bytes] = []

    def get(path: str, **params) -> dict:
        response = client.get(f"/api/v1{path}", params=params)
        assert response.status_code == 200, response.text
        raw.append(response.content)
        return response.json()

    def post(path: str, body: dict) -> dict:
        response = client.post(f"/api/v1{path}", json=body)
        assert response.status_code == 200, response.text
        raw.append(response.content)
        return response.json()

    out: dict = {}

    # 1. Onboarding: demo household (fictional), recipe gallery, commodity names.
    demo = get("/demo/household")["household"]
    recipes = get("/recipes")["recipes"]
    get("/commodities")
    assert set(demo["favorite_recipe_ids"]) <= {r["id"] for r in recipes}
    household = {
        "adults": demo["adults"],
        "children": demo["children"],
        "child_factor_permille": demo["child_factor_permille"],
    }
    province, prev, now = demo["province"], "2026-10", "2026-11"

    # 2. Price provenance for the current month.
    prices = get("/prices", province=province, period=now)
    assert prices["price_snapshot_id"] == demo["demo_snapshot_now"]

    # 3. "Bulan ini": ranking, then drivers of the biggest riser.
    ranking = post(
        "/dishes/ranking",
        {
            "household": household,
            "recipe_ids": demo["favorite_recipe_ids"],
            "province": province,
            "period_prev": prev,
            "period_now": now,
        },
    )
    out["ranking"] = ranking
    risen = ranking["ranked"][0]["recipe_id"]
    out["risen"] = risen
    out["delta"] = post(
        f"/dishes/{risen}/delta",
        {"household": household, "province": province, "period_prev": prev, "period_now": now},
    )["delta"]

    # 4. Swaps for that dish.
    out["swaps"] = post(
        "/swaps/evaluate",
        {"household": household, "recipe_id": risen, "province": province, "period": now},
    )["swaps"]

    # 5. Plan against the lauk & sayur envelope, plus the same plan against the full food budget.
    plan_settings = demo["plan"]
    plan_body = {
        "household": household,
        "province": province,
        "period": now,
        "favorite_recipe_ids": demo["favorite_recipe_ids"],
        "days": plan_settings["days"],
        "slots_per_day": plan_settings["slots_per_day"],
        "max_per_week": plan_settings["max_per_week"],
        "budget": demo["lauk_sayur_envelope"],
        "staples": plan_settings["staples"],
    }
    out["plan"] = post("/plan", plan_body)["plan"]
    out["plan_full_budget"] = post("/plan", {**plan_body, "budget": demo["food_budget"]})["plan"]
    change = out["plan"]["changes"][0]
    out["monthly_impact"] = post(
        "/swaps/monthly-impact",
        {"plan": plan_body, "recipe_id": change["recipe_id"], "rule_id": change["rule_id"]},
    )

    # 6. Shopping list for week 1.
    out["shopping"] = post("/plan/shopping-list", {"plan": plan_body, "week_index": 0})[
        "shopping_list"
    ]

    # 7. Market movers.
    out["market"] = post("/market/movers", {"plan": plan_body, "period_prev": prev})["market"]

    # 8. Budget impact against the lauk & sayur envelope, before and after the plan changes.
    out["impact_before"] = post(
        "/budget/impact",
        {"plan_total": out["plan"]["baseline_total"], "food_envelope": demo["lauk_sayur_envelope"]},
    )["impact"]
    out["impact_after"] = post(
        "/budget/impact",
        {"plan_total": out["plan"]["total"], "food_envelope": demo["lauk_sayur_envelope"]},
    )["impact"]

    # 9. Dompet: Breathing Room before and after.
    def breathing(spend: int) -> dict:
        return post(
            "/dompet/breathing-room",
            {
                "income_low": demo["income"]["low"],
                "income_high": demo["income"]["high"],
                "installments_low": demo["fixed_installments"]["low"],
                "installments_high": demo["fixed_installments"]["high"],
                "food_budget": demo["food_budget"],
                "lauk_sayur_envelope": demo["lauk_sayur_envelope"],
                "lauk_sayur_spend": spend,
            },
        )["breathing_room"]

    out["room_before"] = breathing(out["plan"]["baseline_total"])
    out["room_after"] = breathing(out["plan"]["total"])

    # 10. Tunda Dulu: one wishlist item priced in hours of work (item price typed by the user).
    out["hours"] = post(
        "/tunda/hours-of-work",
        {
            "monthly_income": demo["income"]["low"],
            "work_hours_per_month": demo["work_hours_per_month"],
            "items": [{"id": "stroller", "price": 3_500_000}],
        },
    )["results"][0]["hours"]

    # 11. Explanations grounded in the engine output above.
    out["explain"] = {}
    for kind, facts in (
        ("dish_delta", out["delta"]),
        ("plan", out["plan"]),
        ("market_movers", out["market"]),
        ("budget_impact", out["impact_before"]),
    ):
        for lang in ("id", "en"):
            answer = post("/explain", {"kind": kind, "facts": facts, "lang": lang})
            assert answer["provider"] == "template"
            assert check(answer["text"], facts).ok, answer["text"]
            out["explain"][(kind, lang)] = answer["text"]
    return out, raw


def test_demo_story_matches_pinned_engine_output() -> None:
    out, _ = _run_flow()

    # Ranking of the household's dishes (2 adults + 2 children): prev, now, bps.
    expected = [
        ("telur_balado", 13971, 14821, 608),
        ("sambal_goreng_ayam", 27015, 27724, 262),
        ("sayur_asam", 10269, 10467, 193),
        ("sayur_lodeh", 18389, 18421, 17),
        ("ayam_goreng_bumbu_kuning", 24908, 24826, -33),
    ]
    rows = out["ranking"]["ranked"]
    assert [
        (r["recipe_id"], r["cost_prev"], r["cost_now"], r["delta_bps"]) for r in rows
    ] == expected
    assert out["ranking"]["unpriced"] == []

    # Biggest riser and its cost drivers.
    assert out["risen"] == "telur_balado"
    drivers = out["delta"]["drivers"]
    assert (drivers[0]["commodity_id"], drivers[0]["contribution"]) == ("cabai_merah_keriting", 651)
    assert sum(d["contribution"] for d in drivers) == out["delta"]["delta_rupiah"] == 850

    # Swaps: positive savings only, exact.
    assert out["swaps"]
    assert all(s["savings"] == s["cost_before"] - s["cost_after"] > 0 for s in out["swaps"])

    # Plan against the lauk & sayur envelope: over before, one change brings it under.
    plan = out["plan"]
    assert (plan["budget"], plan["baseline_total"], plan["total"], plan["feasible"]) == (
        1_300_000,
        1_391_358,
        1_242_402,
        True,
    )
    assert [(c["action_id"], c["savings"]) for c in plan["changes"]] == [
        ("swap:ayam_goreng_bumbu_kuning:swap_ayam_to_tempe_plant", 148_956)
    ]
    assert plan["total"] == plan["baseline_total"] - 148_956

    # The same plan against the full food budget needs no change.
    full = out["plan_full_budget"]
    assert (full["changes"], full["total"], full["baseline_total"]) == ([], 1_391_358, 1_391_358)

    # Monthly impact of the accepted swap equals the plan change.
    assert out["monthly_impact"]["monthly_savings"] == 148_956

    # Shopping list reconciles.
    shopping = out["shopping"]
    assert (
        shopping["total"] == sum(line["cost"] for line in shopping["lines"]) == 291_835
    )  # swaps applied (ayam -> tempe)

    # Market movers: sorted, biggest rupiah impact first.
    market = out["market"]
    assert [m["commodity_id"] for m in market["movers"][:2]] == [
        "cabai_merah_keriting",
        "bawang_merah",
    ]
    assert market["total_impact"] == sum(m["impact"] for m in market["movers"])

    # Budget impact against the envelope: over before, under after.
    assert out["impact_before"] == {
        "plan_total": 1_391_358,
        "food_envelope": 1_300_000,
        "remaining": -91_358,
        "over_by": 91_358,
    }
    assert out["impact_after"] == {
        "plan_total": 1_242_402,
        "food_envelope": 1_300_000,
        "remaining": 57_598,
        "over_by": 0,
    }

    # Breathing Room before and after the plan changes.
    assert out["room_before"]["remaining"] == 12_908_642
    assert out["room_after"]["remaining"] == 13_057_598
    assert out["room_after"]["remaining"] - out["room_before"]["remaining"] == 148_956

    # Tunda Dulu: Rp3.500.000 at Rp20.000.000 income, 173 hours per month.
    assert (out["hours"]["minutes"], out["hours"]["hours_rounded"]) == (1817, 30)

    # Explanations carry engine numbers.
    assert "Rp 14.821" in out["explain"][("dish_delta", "id")]
    assert "6,08%" in out["explain"][("dish_delta", "id")]
    assert "Rp 91.358" in out["explain"][("budget_impact", "id")]


def test_demo_story_is_byte_identical_across_runs() -> None:
    _, first = _run_flow()
    _, second = _run_flow()
    assert first == second
