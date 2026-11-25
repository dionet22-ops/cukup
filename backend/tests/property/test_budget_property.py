"""Property tests for budget.py.

P14: remaining and over_by are consistent with plan_total and food_envelope.

Validates: Requirements 10.3
"""

from hypothesis import given
from hypothesis import strategies as st

from app.engine.budget import budget_impact

money = st.integers(min_value=0, max_value=10**12)


@given(plan_total=money, food_envelope=money)
def test_p14_consistent(plan_total: int, food_envelope: int) -> None:
    r = budget_impact(plan_total, food_envelope)
    assert r.remaining == food_envelope - plan_total
    assert r.over_by >= 0
    assert r.over_by == max(0, -r.remaining)
    # Exactly one of remaining > 0, over_by > 0, or both zero.
    assert not (r.remaining > 0 and r.over_by > 0)
    assert max(r.remaining, 0) + plan_total == food_envelope + r.over_by
