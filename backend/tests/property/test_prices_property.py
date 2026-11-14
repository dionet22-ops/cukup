"""Property-based tests for engine/prices.py.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

Property P11: Price resolution respects priority and never returns zero for missing.
  P11a — user override always wins over snapshot and reference.
  P11b — snapshot beats reference when both present and no override.
  P11c — missing commodity raises MissingPriceError, not returns 0.
  P11d — null price_per_ref_unit in reference is treated as missing.
  P11e — reference price from >3 months ago is flagged is_stale=True.
  P11f — reference price from <=3 months ago is not stale.
"""

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.prices import MissingPriceError, PriceResolver


@given(
    snapshot_price=st.integers(min_value=1, max_value=1_000_000),
    ref_price=st.integers(min_value=1, max_value=1_000_000),
    override_price=st.integers(min_value=1, max_value=1_000_000),
)
def test_p11_user_override_wins(
    snapshot_price: int, ref_price: int, override_price: int
) -> None:
    """P11a — User override always wins over snapshot and reference.

    **Validates: Requirement 3.3**
    """
    resolver = PriceResolver(
        snapshot_prices={"x": snapshot_price},
        reference_prices={"x": {"price_per_ref_unit": ref_price, "as_of": "2026-11"}},
        user_overrides={"x": override_price},
        period="2026-11",
    )
    result = resolver.resolve("x")
    assert result.price_per_ref_unit == override_price
    assert result.source_tag == "user_override"


@given(
    snapshot_price=st.integers(min_value=1, max_value=1_000_000),
    ref_price=st.integers(min_value=1, max_value=1_000_000),
)
def test_p11_snapshot_beats_reference(snapshot_price: int, ref_price: int) -> None:
    """P11b — Snapshot beats reference when both present and no override.

    **Validates: Requirement 3.2**
    """
    resolver = PriceResolver(
        snapshot_prices={"y": snapshot_price},
        reference_prices={"y": {"price_per_ref_unit": ref_price, "as_of": "2026-11"}},
        user_overrides={},
        period="2026-11",
    )
    result = resolver.resolve("y")
    assert result.price_per_ref_unit == snapshot_price
    assert result.source_tag == "snapshot"


def test_p11_missing_raises_not_zero() -> None:
    """P11c — Missing commodity raises MissingPriceError, not returns 0.

    **Validates: Requirement 3.4**
    """
    resolver = PriceResolver(
        snapshot_prices={},
        reference_prices={},
        user_overrides={},
        period="2026-11",
    )
    with pytest.raises(MissingPriceError):
        resolver.resolve("nonexistent")


def test_p11_null_reference_is_missing() -> None:
    """P11d — Null price_per_ref_unit in reference is treated as missing.

    **Validates: Requirement 3.4, 3.5**
    """
    resolver = PriceResolver(
        snapshot_prices={},
        reference_prices={"z": {"price_per_ref_unit": None, "as_of": None}},
        user_overrides={},
        period="2026-11",
    )
    with pytest.raises(MissingPriceError):
        resolver.resolve("z")


def test_p11_stale_flag() -> None:
    """P11e — Reference price from >3 months ago is flagged as stale.

    **Validates: Requirement 3.6**
    """
    resolver = PriceResolver(
        snapshot_prices={},
        reference_prices={"w": {"price_per_ref_unit": 10000, "as_of": "2026-06"}},
        user_overrides={},
        period="2026-11",  # 5 months later → stale
    )
    result = resolver.resolve("w")
    assert result.is_stale is True
    assert result.price_per_ref_unit == 10000


def test_p11_not_stale_within_3_months() -> None:
    """P11f — Reference price from <=3 months ago is not stale.

    **Validates: Requirement 3.6**
    """
    resolver = PriceResolver(
        snapshot_prices={},
        reference_prices={"v": {"price_per_ref_unit": 10000, "as_of": "2026-08"}},
        user_overrides={},
        period="2026-11",  # exactly 3 months → not stale
    )
    result = resolver.resolve("v")
    assert result.is_stale is False
