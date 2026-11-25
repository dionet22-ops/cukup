"""Unit tests for delta.rank_deltas and swaps.monthly_impact (dapur-app task 6)."""

import pytest

from app.engine.delta import CostDelta, rank_deltas
from app.engine.money import EngineValidationError
from app.engine.swaps import monthly_impact


def _delta(recipe_id: str, bps: int | None, rupiah: int = 0) -> CostDelta:
    return CostDelta(
        recipe_id=recipe_id,
        cost_prev=0 if bps is None else 1000,
        cost_now=1000 + rupiah,
        delta_rupiah=rupiah,
        delta_bps=bps,
        drivers=(),
    )


def test_demo_ranking_order() -> None:
    # Pinned demo deltas (basis points): telur +608, sambal +262, asam +193, lodeh +17, ayam -33.
    deltas = [
        _delta("sayur_lodeh", 17),
        _delta("ayam_goreng_bumbu_kuning", -33),
        _delta("sayur_asam", 193),
        _delta("telur_balado", 608),
        _delta("sambal_goreng_ayam", 262),
    ]
    assert [d.recipe_id for d in rank_deltas(deltas)] == [
        "telur_balado",
        "sambal_goreng_ayam",
        "sayur_asam",
        "sayur_lodeh",
        "ayam_goreng_bumbu_kuning",
    ]


def test_ties_by_recipe_id_and_undefined_last() -> None:
    deltas = [_delta("z", 100), _delta("b", None), _delta("a", 100), _delta("c", -5)]
    assert [d.recipe_id for d in rank_deltas(deltas)] == ["a", "z", "c", "b"]


def test_empty_and_does_not_mutate_input() -> None:
    assert rank_deltas([]) == ()
    original = [_delta("b", 1), _delta("a", 2)]
    rank_deltas(original)
    assert [d.recipe_id for d in original] == ["b", "a"]


def test_monthly_impact_values() -> None:
    assert monthly_impact(2_483, 60) == 148_980
    assert monthly_impact(0, 10) == 0
    assert monthly_impact(500, 0) == 0


@pytest.mark.parametrize("args", [(-1, 3), (3, -1), (1.5, 3), (3, 2.0), (True, 3)])
def test_monthly_impact_invalid(args: tuple) -> None:
    with pytest.raises(EngineValidationError):
        monthly_impact(*args)
