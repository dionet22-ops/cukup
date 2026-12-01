"""API tests for /schedule/cost, /schedule/needs, /budget/remaining (spec superapp-v1 task 2.3)."""

from __future__ import annotations

import ast
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

SARI = {"adults": 2, "children": 2, "child_factor_permille": 500}
BASE = {"household": SARI, "province": "nasional", "period": "2026-11"}
SLOTS = [
    {"date": "2026-11-02", "meal": "siang", "recipe_id": "telur_balado", "portions": 1},
    {"date": "2026-11-03", "meal": "malam", "recipe_id": "sayur_asam", "portions": 2},
    {"date": "2026-11-09", "meal": "siang", "recipe_id": "telur_balado", "portions": 1},
]


def _post(path: str, body: dict, status: int = 200) -> dict:
    response = client.post(f"/api/v1{path}", json=body)
    assert response.status_code == status, response.text
    return response.json()


# --------------------------------------------------------------------------- /schedule/cost


def test_cost_shape_and_reconciliation() -> None:
    data = _post("/schedule/cost", {**BASE, "slots": SLOTS})
    assert data["currency"] == "IDR"
    assert data["price_snapshot_id"]
    assert data["total"] == sum(s["cost"] for s in data["slots"])
    assert data["complete"] is True
    assert data["missing_commodity_ids"] == []
    assert "delta" not in data
    assert [(s["date"], s["meal"]) for s in data["slots"]] == [
        ("2026-11-02", "siang"),
        ("2026-11-03", "malam"),
        ("2026-11-09", "siang"),
    ]


def test_cost_slots_carry_lines_with_badge_that_sum_to_cost() -> None:
    data = _post("/schedule/cost", {**BASE, "slots": SLOTS[:1]})
    slot = data["slots"][0]
    assert slot["lines"]
    assert slot["cost"] == sum(ln["cost"] for ln in slot["lines"])
    for ln in slot["lines"]:
        assert set(ln) >= {
            "commodity_id",
            "unit",
            "qty_family_base",
            "price_per_ref_unit",
            "cost",
            "badge",
        }
        assert ln["badge"] in {"official", "reference_estimate", "yours"}


def test_cost_compare_to_returns_delta() -> None:
    saved = SLOTS[:2]
    draft = SLOTS
    data = _post("/schedule/cost", {**BASE, "slots": draft, "compare_to": saved})
    saved_total = _post("/schedule/cost", {**BASE, "slots": saved})["total"]
    assert data["compare_to_total"] == saved_total
    assert data["delta"] == data["total"] - saved_total
    assert data["delta"] > 0


def test_cost_empty_slots_is_zero() -> None:
    data = _post("/schedule/cost", {**BASE, "slots": []})
    assert data["total"] == 0 and data["slots"] == []


@pytest.mark.parametrize(
    "patch",
    [
        {"portions": 0},
        {"portions": 21},
        {"portions": 1.5},
        {"meal": "snack"},
        {"date": "02-11-2026"},
        {"extra": 1},
    ],
)
def test_cost_rejects_bad_slot_fields(patch: dict) -> None:
    slot = {**SLOTS[0], **patch}
    _post("/schedule/cost", {**BASE, "slots": [slot]}, status=422)


def test_cost_rejects_more_than_100_slots() -> None:
    many = [
        {
            "date": (date(2026, 11, 1) + timedelta(days=d)).isoformat(),
            "meal": m,
            "recipe_id": "telur_balado",
            "portions": 1,
        }
        for d in range(40)
        for m in ("pagi", "siang", "malam")
    ][:101]
    _post("/schedule/cost", {**BASE, "slots": many}, status=422)
    _post("/schedule/cost", {**BASE, "slots": many[:100]})


def test_cost_engine_validation_errors_are_422() -> None:
    unknown = {**SLOTS[0], "recipe_id": "tidak_ada"}
    _post("/schedule/cost", {**BASE, "slots": [unknown]}, status=422)
    _post("/schedule/cost", {**BASE, "slots": [SLOTS[0], SLOTS[0]]}, status=422)
    bad_date = {**SLOTS[0], "date": "2026-13-45"}
    _post("/schedule/cost", {**BASE, "slots": [bad_date]}, status=422)
    _post("/schedule/cost", {**BASE, "slots": SLOTS, "compare_to": [unknown]}, status=422)


# --------------------------------------------------------------------------- /schedule/needs


def test_needs_weeks_and_merged_list() -> None:
    data = _post("/schedule/needs", {**BASE, "slots": SLOTS})
    assert data["currency"] == "IDR" and data["price_snapshot_id"]
    assert [w["week_start"] for w in data["weeks"]] == ["2026-11-02", "2026-11-09"]
    merged = data["shopping_list"]
    assert merged["total"] == data["total"]
    assert merged["total"] == sum(ln["cost"] for ln in merged["lines"])
    ids = [ln["commodity_id"] for ln in merged["lines"]]
    assert ids == sorted(ids) and len(ids) == len(set(ids))
    assert data["subtracted"] == []
    assert all("badge" in ln for ln in merged["lines"])
    for week in data["weeks"]:
        assert week["total"] == sum(ln["cost"] for ln in week["lines"])


def test_needs_owned_subtracts_only_when_given() -> None:
    full = _post("/schedule/needs", {**BASE, "slots": SLOTS})
    victim = full["shopping_list"]["lines"][0]["commodity_id"]
    owned = _post("/schedule/needs", {**BASE, "slots": SLOTS, "owned": [victim, "tidak_ada"]})
    assert [ln["commodity_id"] for ln in owned["subtracted"]] == [victim]
    assert victim not in [ln["commodity_id"] for ln in owned["shopping_list"]["lines"]]
    assert owned["subtracted"][0]["cost"] + owned["total"] == full["total"]
    empty = _post("/schedule/needs", {**BASE, "slots": SLOTS, "owned": []})
    assert empty["subtracted"] == [] and empty["total"] == full["total"]


def test_needs_validation_errors() -> None:
    _post("/schedule/needs", {**BASE, "slots": [{**SLOTS[0], "portions": 0}]}, status=422)
    _post("/schedule/needs", {**BASE, "slots": [SLOTS[0], SLOTS[0]]}, status=422)
    _post("/schedule/needs", {**BASE, "slots": SLOTS, "owned": ["Bad Id"]}, status=422)
    _post("/schedule/needs", {**BASE, "slots": SLOTS, "compare_to": SLOTS}, status=422)


# --------------------------------------------------------------------------- /budget/remaining


def test_budget_remaining_uses_actual_spend_only() -> None:
    data = _post("/budget/remaining", {"budget": 3_000_000, "actual_spend": 1_250_000})
    assert data["currency"] == "IDR"
    assert data["remaining"] == 1_750_000
    over = _post("/budget/remaining", {"budget": 100, "actual_spend": 250})
    assert over["remaining"] == -150


@pytest.mark.parametrize(
    "body",
    [
        {"budget": -1, "actual_spend": 0},
        {"budget": 1, "actual_spend": -1},
        {"budget": 1.5, "actual_spend": 0},
        {"budget": 1, "actual_spend": 0, "plan_total": 5},
        {"budget": 1, "actual_spend": 0, "purchases": [1]},
        {"budget": 1, "purchases": [1, -1]},
        {"budget": 1, "purchases": [True]},
        {"budget": 1, "purchases": [1.5]},
    ],
)
def test_budget_remaining_rejects_invalid(body: dict) -> None:
    _post("/budget/remaining", body, status=422)


def test_budget_remaining_sums_purchases_in_the_engine() -> None:
    data = _post("/budget/remaining", {"budget": 1_000, "purchases": [100, 250, 0]})
    assert data["actual_spend"] == 350
    assert data["remaining"] == 650
    assert data["currency"] == "IDR"
    assert "price_snapshot_id" in data


def test_budget_remaining_without_spend_is_zero_spend() -> None:
    for body in ({"budget": 500}, {"budget": 500, "purchases": []}):
        data = _post("/budget/remaining", body)
        assert data["actual_spend"] == 0
        assert data["remaining"] == 500


# --------------------------------------------------------------------------- router purity


def test_new_routers_contain_no_arithmetic() -> None:
    source = Path(__file__).resolve().parents[2] / "app" / "api" / "routes.py"
    tree = ast.parse(source.read_text(encoding="utf-8"))
    names = {
        "schedule_cost_route",
        "schedule_needs_route",
        "budget_remaining_route",
        "_needs_body",
        "_slots_in",
        "_schedule_recipes",
    }
    funcs = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in names]
    assert {f.name for f in funcs} == names
    for func in funcs:
        for node in ast.walk(func):
            assert not isinstance(node, ast.BinOp | ast.AugAssign), f"{func.name}: arithmetic"
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
                assert node.func.id not in {"sum", "round", "div_round_half_up"}, func.name
