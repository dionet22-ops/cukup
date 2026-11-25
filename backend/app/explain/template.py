"""template.py — Deterministic explanations from engine facts (no LLM, no key needed).

Every number printed is read from `facts` (rupiah as-is, percent from basis points), so the
text always passes the number guard. Copy avoids shaming vocabulary; it says prices changed
and the family can adapt.
"""

from __future__ import annotations

from typing import Any

from app.engine.money import EngineValidationError
from app.explain.numfmt import format_percent, format_rupiah

KINDS = ("dish_delta", "plan", "market_movers", "budget_impact")
LANGS = ("id", "en")


def _req(facts: dict[str, Any], key: str) -> Any:
    if key not in facts:
        raise EngineValidationError(f"explain: facts missing '{key}'")
    return facts[key]


def _req_int(facts: dict[str, Any], key: str) -> int:
    value = _req(facts, key)
    if isinstance(value, bool) or not isinstance(value, int):
        raise EngineValidationError(f"explain: facts['{key}'] must be an int")
    return value


def _label(row: dict[str, Any], name_key: str, id_key: str) -> str:
    name = row.get(name_key)
    if isinstance(name, str) and name:
        return name
    return str(row.get(id_key, "")).replace("_", " ")


def _dir(value: int, lang: str) -> str:
    if value > 0:
        return "naik" if lang == "id" else "up"
    if value < 0:
        return "turun" if lang == "id" else "down"
    return "stabil" if lang == "id" else "flat"


def _dish_delta(facts: dict[str, Any], lang: str) -> str:
    name = _label(facts, "recipe_name", "recipe_id")
    prev = _req_int(facts, "cost_prev")
    now = _req_int(facts, "cost_now")
    delta = _req_int(facts, "delta_rupiah")
    bps = facts.get("delta_bps")
    pct = format_percent(bps, lang) if isinstance(bps, int) and not isinstance(bps, bool) else None

    if delta == 0:
        if lang == "id":
            return f"{name}: biaya per makan keluarga stabil di {format_rupiah(now)}."
        return f"{name}: the family cost per meal is flat at {format_rupiah(now)}."

    direction = _dir(delta, lang)
    amount = format_rupiah(abs(delta))
    if lang == "id":
        pct_part = f", {pct}" if pct else ""
        text = (
            f"{name}: biaya per makan keluarga {direction} dari {format_rupiah(prev)} "
            f"menjadi {format_rupiah(now)} ({direction} {amount}{pct_part}) dibanding bulan lalu."
        )
    else:
        pct_part = f", {pct}" if pct else ""
        text = (
            f"{name}: the family cost per meal went {direction} from {format_rupiah(prev)} "
            f"to {format_rupiah(now)} ({direction} {amount}{pct_part}) versus last month."
        )

    drivers = facts.get("drivers")
    if isinstance(drivers, list) and drivers and isinstance(drivers[0], dict):
        top = drivers[0]
        contribution = top.get("contribution")
        if isinstance(contribution, int) and not isinstance(contribution, bool) and contribution:
            cname = _label(top, "commodity_name", "commodity_id")
            camount = format_rupiah(abs(contribution))
            if lang == "id":
                text += f" Penyebab terbesar: {cname}, {_dir(contribution, lang)} {camount}."
            else:
                text += f" Biggest driver: {cname}, {_dir(contribution, lang)} {camount}."
    if lang == "id":
        text += " Lihat tukar pintar agar rasa tetap terjaga."
    else:
        text += " Check the smart swaps to keep the taste."
    return text


def _plan(facts: dict[str, Any], lang: str) -> str:
    total = format_rupiah(_req_int(facts, "total"))
    budget = format_rupiah(_req_int(facts, "budget"))
    feasible = bool(_req(facts, "feasible"))
    changes = facts.get("changes") or []
    if not feasible:
        shortfall = format_rupiah(_req_int(facts, "shortfall"))
        if lang == "id":
            return (
                f"Menu bulan ini {total}, masih {shortfall} di atas anggaran {budget}. "
                "Perlu penyesuaian lain."
            )
        return (
            f"This month's menu is {total}, still {shortfall} above the {budget} budget. "
            "Other adjustments are needed."
        )
    if changes:
        if lang == "id":
            return f"Dengan tukar pintar, menu bulan ini {total}, masih dalam anggaran {budget}."
        return f"With smart swaps, this month's menu is {total}, within the {budget} budget."
    if lang == "id":
        return f"Menu favorit keluarga muat dalam anggaran: {total} dari {budget}."
    return f"The family's favorite menu fits the budget: {total} of {budget}."


def _market_movers(facts: dict[str, Any], lang: str) -> str:
    movers = _req(facts, "movers")
    total_impact = _req_int(facts, "total_impact")
    if not isinstance(movers, list) or not movers:
        if lang == "id":
            return "Belum ada pergerakan harga untuk bahan menu Anda."
        return "No price movements yet for your menu ingredients."

    top = movers[0]
    if not isinstance(top, dict):
        raise EngineValidationError("explain: facts['movers'] rows must be objects")
    name = _label(top, "commodity_name", "commodity_id")
    bps = top.get("delta_bps")
    impact = top.get("impact")
    if not isinstance(impact, int) or isinstance(impact, bool):
        raise EngineValidationError("explain: movers[0]['impact'] must be an int")
    has_bps = isinstance(bps, int) and not isinstance(bps, bool)
    direction = _dir(bps if has_bps else impact, lang)
    pct = f" {format_percent(bps, lang)}" if has_bps and bps else ""
    total_dir = _dir(total_impact, lang)
    total_text = format_rupiah(abs(total_impact))
    impact_text = format_rupiah(abs(impact))
    if lang == "id":
        return (
            f"Pergerakan terbesar: {name} {direction}{pct}, dampak ke menu bulan ini "
            f"{impact_text}. Total dampak semua bahan: {total_dir} {total_text}."
        )
    return (
        f"Biggest mover: {name} {direction}{pct}, impact on this month's menu "
        f"{impact_text}. Total impact across ingredients: {total_dir} {total_text}."
    )


def _budget_impact(facts: dict[str, Any], lang: str) -> str:
    plan_total = format_rupiah(_req_int(facts, "plan_total"))
    envelope = format_rupiah(_req_int(facts, "food_envelope"))
    over_by = _req_int(facts, "over_by")
    if over_by == 0:
        remaining = format_rupiah(_req_int(facts, "remaining"))
        if lang == "id":
            return (
                f"Rencana makan bulan ini {plan_total} dari anggaran {envelope}. "
                f"Ruang napas tersisa {remaining}."
            )
        return (
            f"This month's meal plan is {plan_total} of the {envelope} budget. "
            f"Breathing room left: {remaining}."
        )
    over = format_rupiah(over_by)
    if lang == "id":
        return (
            f"Rencana makan bulan ini {plan_total}, {over} di atas anggaran {envelope}. "
            "Tukar pintar bisa membantu menyesuaikan."
        )
    return (
        f"This month's meal plan is {plan_total}, {over} above the {envelope} budget. "
        "Smart swaps can help adjust."
    )


_BUILDERS = {
    "dish_delta": _dish_delta,
    "plan": _plan,
    "market_movers": _market_movers,
    "budget_impact": _budget_impact,
}


class TemplateExplainer:
    """Deterministic explainer. Provider label: "template"."""

    provider = "template"

    def explain(self, kind: str, facts: dict[str, Any], lang: str = "id") -> str:
        """Render an explanation from engine facts.

        Args:
            kind:  One of KINDS.
            facts: Engine output as plain data (see `to_plain`); rupiah in whole rupiah,
                   percent changes in basis points.
            lang:  "id" or "en".

        Returns:
            Explanation text using only numbers present in `facts`.

        Raises:
            EngineValidationError: Unknown kind or language, or facts missing a field.
        """
        if kind not in _BUILDERS:
            raise EngineValidationError(f"explain: unknown kind '{kind}', expected {KINDS}")
        if lang not in LANGS:
            raise EngineValidationError(f"explain: unknown lang '{lang}', expected {LANGS}")
        if not isinstance(facts, dict):
            raise EngineValidationError("explain: facts must be an object")
        return _BUILDERS[kind](facts, lang)
