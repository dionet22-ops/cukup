"""Property tests for delta.rank_deltas and swaps.monthly_impact.

P17: ranking is a permutation of its input and is ordered by (defined bps desc, undefined last,
     recipe_id asc).
P18: monthly_impact == savings_per_meal * occurrences; zero occurrences gives zero.

Validates: dapur-app Requirements 14.4, 14.5
"""

from hypothesis import given
from hypothesis import strategies as st

from app.engine.delta import CostDelta, rank_deltas
from app.engine.swaps import monthly_impact

delta_st = st.builds(
    lambda rid, bps: CostDelta(
        recipe_id=rid, cost_prev=0, cost_now=0, delta_rupiah=0, delta_bps=bps, drivers=()
    ),
    st.text("abcdef", min_size=1, max_size=3),
    st.one_of(st.none(), st.integers(-20_000, 20_000)),
)
deltas_st = st.lists(delta_st, max_size=12, unique_by=lambda d: d.recipe_id)


@given(deltas_st)
def test_p17_permutation_and_order(deltas: list[CostDelta]) -> None:
    ranked = rank_deltas(deltas)
    assert sorted(ranked, key=lambda d: d.recipe_id) == sorted(deltas, key=lambda d: d.recipe_id)
    keys = [(d.delta_bps is None, -(d.delta_bps or 0), d.recipe_id) for d in ranked]
    assert keys == sorted(keys)


@given(deltas_st)
def test_p17_idempotent(deltas: list[CostDelta]) -> None:
    assert rank_deltas(rank_deltas(deltas)) == rank_deltas(deltas)


@given(st.integers(0, 10**9), st.integers(0, 10**4))
def test_p18_monthly_impact(savings: int, occurrences: int) -> None:
    assert monthly_impact(savings, occurrences) == savings * occurrences
    assert monthly_impact(savings, 0) == 0
