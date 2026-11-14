"""Property-based tests for engine/money.py.

**Validates: Requirement 1.2** — single round-half-up helper on integers.
**Validates: Requirement 1.1** — money values are non-negative integers.
**Validates: Requirement 1.4** — validation error on negative inputs.

Property P1 (from design.md):
  For all non-negative n and positive d:
    1. result >= 0
    2. |result - n/d| <= 0.5  (rounding error bound)
    3. result == math.floor(n/d + 0.5)  (agrees with float-based round-half-up,
       using float only as an independent oracle, not in the implementation)
"""

import math

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.money import EngineValidationError, div_round_half_up

# Strategies
non_negative_ints = st.integers(min_value=0, max_value=10**12)
positive_ints = st.integers(min_value=1, max_value=10**9)
negative_ints = st.integers(max_value=-1)


@given(n=non_negative_ints, d=positive_ints)
@settings(max_examples=10_000)
def test_p1_result_is_non_negative(n: int, d: int) -> None:
    """P1a — result is always non-negative.

    **Validates: Requirement 1.1, 1.2**
    """
    result = div_round_half_up(n, d)
    assert result >= 0


@given(n=non_negative_ints, d=positive_ints)
@settings(max_examples=10_000)
def test_p1_rounding_error_at_most_half(n: int, d: int) -> None:
    """P1b — rounding error is at most 0.5.

    |result - n/d| <= 0.5

    **Validates: Requirement 1.2**
    """
    result = div_round_half_up(n, d)
    # Use fractions to avoid float imprecision in the oracle check
    # 2 * |result * d - n| <= d  ⟺  |result - n/d| <= 0.5
    assert 2 * abs(result * d - n) <= d


@given(n=non_negative_ints, d=positive_ints)
@settings(max_examples=10_000)
def test_p1_agrees_with_float_oracle(n: int, d: int) -> None:
    """P1c — agrees with math.floor(n/d + 0.5) for values where float is exact.

    Uses float only as an independent cross-check oracle; float is never
    used in the implementation itself.

    **Validates: Requirement 1.2**
    """
    result = div_round_half_up(n, d)
    # Float oracle is reliable when n and d are small enough to be exact in float64
    # (mantissa = 53 bits ≈ 9 × 10^15; our strategy caps at 10^12 × 1 and 10^9)
    if n <= 10**9 and d <= 10**6:
        expected = math.floor(n / d + 0.5)
        assert result == expected


@given(n=negative_ints, d=positive_ints)
def test_p1_negative_numerator_raises(n: int, d: int) -> None:
    """P1d — negative numerator always raises EngineValidationError.

    **Validates: Requirement 1.4**
    """
    with pytest.raises(EngineValidationError):
        div_round_half_up(n, d)


@given(n=non_negative_ints, d=st.integers(max_value=0))
def test_p1_non_positive_denominator_raises(n: int, d: int) -> None:
    """P1e — zero or negative denominator always raises EngineValidationError.

    **Validates: Requirement 1.4**
    """
    with pytest.raises(EngineValidationError):
        div_round_half_up(n, d)


@given(n=non_negative_ints, d=positive_ints)
@settings(max_examples=5_000)
def test_p1_result_is_integer(n: int, d: int) -> None:
    """P1f — result is always a plain int.

    **Validates: Requirement 1.1**
    """
    result = div_round_half_up(n, d)
    assert isinstance(result, int)
