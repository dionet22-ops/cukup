"""Unit tests for the explain package: guard, template, LLM stub, service fallback."""

import logging

import pytest

from app.engine.money import EngineValidationError
from app.explain.guard import allowed_numbers, check, extract_numbers
from app.explain.llm import LLMExplainer, LLMUnavailable
from app.explain.numfmt import format_percent, format_rupiah
from app.explain.service import configured_provider, explain
from app.explain.template import TemplateExplainer

# --------------------------------------------------------------------------- guard patterns


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Rp 46.000", [46000]),
        ("Rp46.000", [46000]),
        ("46rb", [46000]),
        ("46 ribu", [46000]),
        ("Rp 46rb", [46000]),
        ("1,9 juta", [1_900_000]),
        ("Rp 1,9 juta", [1_900_000]),
        ("46K", [46000]),
        ("7%", [700]),
        ("7,4%", [740]),
        ("3.75%", [375]),
        ("37,5%", [3750]),
        ("Rp40.000–50.000", [40000, 50000]),
        ("Rp40.000-50.000", [40000, 50000]),
        ("40-50 rb", [40000, 50000]),
        ("12 hari", [12]),
        ("Rp 46.000.", [46000]),
    ],
)
def test_extraction_normalizes(text: str, expected: list[int]) -> None:
    result = extract_numbers(text)
    assert sorted(result.numbers) == sorted(expected)
    assert not result.word_form
    assert not result.unparseable


@pytest.mark.parametrize(
    "text", ["empat puluh ribu rupiah", "sekitar seratus", "tiga ratus", "dua juta", "sepuluh"]
)
def test_word_form_rejects(text: str) -> None:
    assert extract_numbers(text).word_form
    assert not check(text, {"x": 40}).ok
    assert check(text, {"x": 40}).reason == "word_form"


def test_ribu_after_digit_is_not_word_form() -> None:
    assert not extract_numbers("46 ribu").word_form


def test_bare_decimal_is_unparseable() -> None:
    assert check("sekitar 3,5 kali", {"a": 3}).reason == "unparseable"


def test_allowed_set_has_facts_abs_and_counts() -> None:
    allowed = allowed_numbers({"a": -250, "b": [1000, {"c": True}], "d": "7"})
    assert {-250, 250, 1000, 0, 31} <= allowed
    assert 32 not in allowed
    assert 7 in allowed  # counting number, not from the string value
    assert 1 in allowed  # counting number; bool True is not added as a fact


def test_foreign_number_rejected() -> None:
    result = check("Naik Rp 47.000", {"delta": 46000})
    assert not result.ok
    assert result.reason == "foreign_number"
    assert result.foreign == (47000,)


def test_number_present_in_facts_passes() -> None:
    assert check("Naik Rp 46.000 atau 25%", {"delta": 46000, "bps": 2500}).ok


def test_negative_fact_matches_magnitude() -> None:
    assert check("Turun 12%", {"bps": -1200}).ok


def test_range_each_end_checked_independently() -> None:
    assert check("Rp40.000–50.000", {"a": 40000, "b": 50000}).ok
    assert not check("Rp40.000–50.000", {"a": 40000}).ok


# --------------------------------------------------------------------------- formatting


def test_format_rupiah_and_percent() -> None:
    assert format_rupiah(1234567) == "Rp 1.234.567"
    assert format_rupiah(0) == "Rp 0"
    assert format_percent(2500, "id") == "25%"
    assert format_percent(-375, "id") == "3,75%"
    assert format_percent(375, "en") == "3.75%"
    assert format_percent(3750, "id") == "37,5%"


# --------------------------------------------------------------------------- template

DELTA_FACTS = {
    "recipe_id": "sayur_asam",
    "recipe_name": "Sayur Asam",
    "cost_prev": 10000,
    "cost_now": 12500,
    "delta_rupiah": 2500,
    "delta_bps": 2500,
    "drivers": [
        {"commodity_id": "cabai_rawit_merah", "contribution": 1800},
        {"commodity_id": "bawang_merah", "contribution": 700},
    ],
}


def test_template_dish_delta_id_exact() -> None:
    text = TemplateExplainer().explain("dish_delta", DELTA_FACTS, "id")
    assert text == (
        "Sayur Asam: biaya per makan keluarga naik dari Rp 10.000 menjadi Rp 12.500 "
        "(naik Rp 2.500, 25%) dibanding bulan lalu. Penyebab terbesar: cabai rawit merah, "
        "naik Rp 1.800. Lihat tukar pintar agar rasa tetap terjaga."
    )
    assert check(text, DELTA_FACTS).ok


def test_template_dish_delta_en_exact() -> None:
    text = TemplateExplainer().explain("dish_delta", DELTA_FACTS, "en")
    assert text == (
        "Sayur Asam: the family cost per meal went up from Rp 10.000 to Rp 12.500 "
        "(up Rp 2.500, 25%) versus last month. Biggest driver: cabai rawit merah, "
        "up Rp 1.800. Check the smart swaps to keep the taste."
    )
    assert check(text, DELTA_FACTS).ok


def test_template_dish_delta_flat_and_down() -> None:
    flat = {**DELTA_FACTS, "cost_now": 10000, "delta_rupiah": 0, "delta_bps": 0, "drivers": []}
    assert "stabil" in TemplateExplainer().explain("dish_delta", flat, "id")
    down = {**DELTA_FACTS, "cost_now": 9000, "delta_rupiah": -1000, "delta_bps": -1000}
    text = TemplateExplainer().explain("dish_delta", down, "id")
    assert "turun" in text and check(text, down).ok


def test_template_budget_impact() -> None:
    under = {
        "plan_total": 2_400_000,
        "food_envelope": 3_000_000,
        "remaining": 600_000,
        "over_by": 0,
    }
    over = {
        "plan_total": 3_250_000,
        "food_envelope": 3_000_000,
        "remaining": -250_000,
        "over_by": 250_000,
    }
    t_under = TemplateExplainer().explain("budget_impact", under, "id")
    assert "Ruang napas tersisa Rp 600.000" in t_under
    t_over = TemplateExplainer().explain("budget_impact", over, "en")
    assert "Rp 250.000 above" in t_over
    assert check(t_under, under).ok and check(t_over, over).ok


def test_template_plan_variants() -> None:
    base = {
        "total": 2_900_000,
        "budget": 3_000_000,
        "feasible": True,
        "shortfall": 0,
        "changes": [],
    }
    assert "muat dalam anggaran" in TemplateExplainer().explain("plan", base, "id")
    swapped = {**base, "changes": [{"savings": 5000}]}
    assert "tukar pintar" in TemplateExplainer().explain("plan", swapped, "id")
    infeasible = {**base, "total": 3_100_000, "feasible": False, "shortfall": 100_000}
    text = TemplateExplainer().explain("plan", infeasible, "en")
    assert "Rp 100.000 above" in text and check(text, infeasible).ok


def test_template_market_movers() -> None:
    facts = {
        "movers": [
            {"commodity_id": "cabai_merah_besar", "delta_bps": -1397, "impact": -4000},
            {"commodity_id": "bawang_merah", "delta_bps": 1757, "impact": 1500},
        ],
        "total_impact": -2500,
    }
    text = TemplateExplainer().explain("market_movers", facts, "id")
    assert "cabai merah besar turun 13,97%" in text
    assert "Total dampak semua bahan: turun Rp 2.500" in text
    assert check(text, facts).ok
    empty = {"movers": [], "total_impact": 0}
    assert "Belum ada" in TemplateExplainer().explain("market_movers", empty, "id")


def test_template_errors() -> None:
    t = TemplateExplainer()
    with pytest.raises(EngineValidationError):
        t.explain("nope", {}, "id")
    with pytest.raises(EngineValidationError):
        t.explain("plan", {}, "id")
    with pytest.raises(EngineValidationError):
        t.explain("plan", {}, "fr")
    with pytest.raises(EngineValidationError):
        t.explain("budget_impact", {"plan_total": "x", "food_envelope": 1, "over_by": 0}, "id")


# --------------------------------------------------------------------------- LLM stub + service

BUDGET_FACTS = {"plan_total": 100, "food_envelope": 200, "remaining": 100, "over_by": 0}


class _FakeClient:
    def __init__(self, reply: str | Exception) -> None:
        self.reply = reply
        self.prompts: list[str] = []

    def complete(self, prompt: str) -> str:
        self.prompts.append(prompt)
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


def test_llm_stub_without_client_raises() -> None:
    with pytest.raises(LLMUnavailable):
        LLMExplainer().explain("plan", {}, "id")


def test_llm_prompt_contains_facts_and_kind() -> None:
    prompt = LLMExplainer().build_prompt("budget_impact", BUDGET_FACTS, "id")
    assert '"plan_total":100' in prompt and "budget_impact" in prompt and "{facts}" not in prompt


def test_default_provider_is_template(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("EXPLAINER_PROVIDER", raising=False)
    assert configured_provider() == "template"
    result = explain("budget_impact", BUDGET_FACTS)
    assert result.provider == "template"


def test_env_selects_llm_and_unknown_value_falls_back(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("EXPLAINER_PROVIDER", "llm")
    assert configured_provider() == "llm"
    monkeypatch.setenv("EXPLAINER_PROVIDER", "something-else")
    assert configured_provider() == "template"


def test_llm_text_used_when_guard_passes() -> None:
    client = _FakeClient("Ruang napas Rp 100 bulan ini.")
    result = explain("budget_impact", BUDGET_FACTS, provider="llm", llm=LLMExplainer(client))
    assert (result.provider, result.text) == ("llm", "Ruang napas Rp 100 bulan ini.")
    assert client.prompts


def test_llm_foreign_number_falls_back_to_template(caplog: pytest.LogCaptureFixture) -> None:
    client = _FakeClient("Ruang napas Rp 999.999 bulan ini.")
    with caplog.at_level(logging.INFO, logger="cukup.explain"):
        result = explain("budget_impact", BUDGET_FACTS, provider="llm", llm=LLMExplainer(client))
    assert result.provider == "template"
    assert "foreign_number" in caplog.text
    assert "999" not in caplog.text


def test_llm_word_form_falls_back() -> None:
    client = _FakeClient("Sisa seratus rupiah.")
    result = explain("budget_impact", BUDGET_FACTS, provider="llm", llm=LLMExplainer(client))
    assert result.provider == "template"


def test_llm_client_error_falls_back() -> None:
    client = _FakeClient(RuntimeError("boom"))
    result = explain("budget_impact", BUDGET_FACTS, provider="llm", llm=LLMExplainer(client))
    assert result.provider == "template"


def test_llm_unconfigured_falls_back() -> None:
    assert explain("budget_impact", BUDGET_FACTS, provider="llm").provider == "template"


def test_explain_invalid_kind_raises_even_with_llm() -> None:
    with pytest.raises(EngineValidationError):
        explain("nope", {}, provider="llm")
