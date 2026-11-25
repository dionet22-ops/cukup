"""Property tests for tunda.py.

P16: minutes are monotone non-decreasing in price and non-increasing in income;
price == income gives exactly work_hours * 60 minutes; zero price gives zero;
hours_rounded is the half-up rounding of minutes / 60.

Validates: dapur-app Requirements 10.2, 14.3
"""

from hypothesis import given
from hypothesis import strategies as st

from app.engine.money import div_round_half_up
from app.engine.tunda import hours_of_work

price_st = st.integers(0, 10**10)
income_st = st.integers(1, 10**10)
hours_st = st.integers(1, 744)


@given(p1=price_st, p2=price_st, income=income_st, hours=hours_st)
def test_p16_monotone_in_price(p1: int, p2: int, income: int, hours: int) -> None:
    low, high = sorted((p1, p2))
    assert hours_of_work(low, income, hours).minutes <= hours_of_work(high, income, hours).minutes


@given(price=price_st, i1=income_st, i2=income_st, hours=hours_st)
def test_p16_antitone_in_income(price: int, i1: int, i2: int, hours: int) -> None:
    low, high = sorted((i1, i2))
    assert hours_of_work(price, low, hours).minutes >= hours_of_work(price, high, hours).minutes


@given(income=income_st, hours=hours_st)
def test_p16_price_equals_income(income: int, hours: int) -> None:
    result = hours_of_work(income, income, hours)
    assert result.minutes == hours * 60
    assert result.hours_rounded == hours


@given(income=income_st, hours=hours_st)
def test_p16_zero_price(income: int, hours: int) -> None:
    result = hours_of_work(0, income, hours)
    assert (result.minutes, result.hours_rounded) == (0, 0)


@given(price=price_st, income=income_st, hours=hours_st)
def test_p16_hours_rounding(price: int, income: int, hours: int) -> None:
    result = hours_of_work(price, income, hours)
    assert result.hours_rounded == div_round_half_up(result.minutes, 60)
    assert result.minutes == div_round_half_up(price * hours * 60, income)
