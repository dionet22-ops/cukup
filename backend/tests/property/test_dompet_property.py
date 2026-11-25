"""Property tests for dompet.py.

P19: remaining == income - installments - sum(envelopes); over_by == max(0, -remaining);
more spend never increases remaining; conservative range result <= any exact in-range result.

Validates: dapur-app Requirements 8, 14.2
"""

from hypothesis import given
from hypothesis import strategies as st

from app.engine.dompet import (
    Envelope,
    breathing_room,
    breathing_room_from_ranges,
    food_envelopes,
)

money = st.integers(0, 10**11)
envelopes_st = st.lists(
    st.tuples(st.text("abcdefgh", min_size=1, max_size=4), money),
    max_size=6,
    unique_by=lambda t: t[0],
).map(lambda items: [Envelope(i, a) for i, a in items])


@given(income=money, installments=money, envelopes=envelopes_st)
def test_p19_formula_and_over_by(income: int, installments: int, envelopes: list[Envelope]) -> None:
    result = breathing_room(income, installments, envelopes)
    assert result.envelopes_total == sum(e.amount for e in envelopes)
    assert result.remaining == income - installments - result.envelopes_total
    assert result.over_by == max(0, -result.remaining)
    assert [e.id for e in result.envelopes] == sorted(e.id for e in envelopes)


@given(income=money, installments=money, envelopes=envelopes_st, extra=money)
def test_p19_more_spend_never_increases_remaining(
    income: int, installments: int, envelopes: list[Envelope], extra: int
) -> None:
    base = breathing_room(income, installments, envelopes)
    more = breathing_room(income, installments, [*envelopes, Envelope("zzzz_extra", extra)])
    assert more.remaining <= base.remaining
    assert base.remaining - more.remaining == extra


@given(
    income=st.tuples(money, money).map(sorted),
    installments=st.tuples(money, money).map(sorted),
    envelopes=envelopes_st,
    pick=st.tuples(st.booleans(), st.booleans()),
)
def test_p19_conservative_is_lower_bound(income, installments, envelopes, pick) -> None:
    (i_lo, i_hi), (c_lo, c_hi) = income, installments
    conservative = breathing_room_from_ranges(i_lo, i_hi, c_lo, c_hi, envelopes)
    exact = breathing_room(i_hi if pick[0] else i_lo, c_hi if pick[1] else c_lo, envelopes)
    assert conservative.remaining <= exact.remaining
    assert conservative.basis == ("exact" if i_lo == i_hi and c_lo == c_hi else "conservative")


@given(
    food_budget=money,
    envelope_share=st.integers(0, 1000),
    spend=money,
)
def test_p19_food_envelopes_split(food_budget: int, envelope_share: int, spend: int) -> None:
    envelope = min(food_budget, envelope_share * food_budget // 1000)
    lauk, other = food_envelopes(food_budget, envelope, spend)
    assert lauk.amount == spend
    assert other.amount == food_budget - envelope
    assert other.amount + envelope == food_budget
