"""Property tests for the explain package.

P10: template explanation always passes the guard; an injected foreign number always fails.

Validates: Requirements 8.2
"""

from __future__ import annotations

from hypothesis import assume, given, settings
from hypothesis import strategies as st

from app.explain.guard import allowed_numbers, check
from app.explain.numfmt import format_percent, format_rupiah
from app.explain.template import KINDS, TemplateExplainer

money = st.integers(0, 10**10)
signed = st.integers(-(10**9), 10**9)
bps = st.integers(-100_000, 100_000)
ids = st.sampled_from(["cabai_rawit_merah", "bawang_merah", "beras_medium_1", "sayur_asam"])


@st.composite
def _facts(draw):
    kind = draw(st.sampled_from(KINDS))
    if kind == "dish_delta":
        return kind, {
            "recipe_id": draw(ids),
            "cost_prev": draw(money),
            "cost_now": draw(money),
            "delta_rupiah": draw(signed),
            "delta_bps": draw(st.one_of(st.none(), bps)),
            "drivers": draw(
                st.lists(
                    st.fixed_dictionaries({"commodity_id": ids, "contribution": signed}),
                    max_size=3,
                )
            ),
        }
    if kind == "plan":
        feasible = draw(st.booleans())
        return kind, {
            "total": draw(money),
            "budget": draw(money),
            "feasible": feasible,
            "shortfall": draw(money) if not feasible else 0,
            "changes": draw(st.lists(st.fixed_dictionaries({"savings": money}), max_size=40)),
        }
    if kind == "market_movers":
        return kind, {
            "movers": draw(
                st.lists(
                    st.fixed_dictionaries(
                        {
                            "commodity_id": ids,
                            "delta_bps": st.one_of(st.none(), bps),
                            "impact": signed,
                        }
                    ),
                    max_size=4,
                )
            ),
            "total_impact": draw(signed),
        }
    over_by = draw(money)
    return kind, {
        "plan_total": draw(money),
        "food_envelope": draw(money),
        "remaining": draw(money) if over_by == 0 else -over_by,
        "over_by": over_by,
    }


@given(_facts(), st.sampled_from(["id", "en"]))
@settings(max_examples=200)
def test_p10_template_always_passes_guard(case, lang) -> None:
    kind, facts = case
    text = TemplateExplainer().explain(kind, facts, lang)
    result = check(text, facts)
    assert result.ok, (text, result)


@given(
    _facts(),
    st.sampled_from(["id", "en"]),
    st.integers(32, 10**10),
    st.sampled_from(["rp", "pct", "bare"]),
)
@settings(max_examples=200)
def test_p10_injected_foreign_number_fails(case, lang, n, style) -> None:
    kind, facts = case
    allowed = allowed_numbers(facts)
    if style == "rp":
        injected, value = f" Tambahan {format_rupiah(n)}.", n
    elif style == "pct":
        injected, value = f" Tambahan {format_percent(n, lang)}.", n  # n bps
    else:
        injected, value = f" Tambahan {n}.", n
    assume(value not in allowed)
    text = TemplateExplainer().explain(kind, facts, lang) + injected
    result = check(text, facts)
    assert not result.ok
    assert result.reason == "foreign_number"
