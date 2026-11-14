"""prices.py — Price resolution by priority: user override > snapshot > reference.

No I/O, no framework imports. All prices are non-negative integers (IDR Rupiah).

Priority order:
    1. user_overrides  (household-specific, keyed by commodity_id)
    2. snapshot_prices (provincial monthly snapshot, keyed by commodity_id)
    3. reference_prices (seed estimates, keyed by commodity_id)
       - Skipped if price_per_ref_unit is None or 0.
       - Flagged is_stale if as_of is more than 3 calendar months before period.
    4. MissingPriceError if none of the above yields a positive price.

Zero guard: a resolved price of 0 from any source raises MissingPriceError rather
than propagating a silent bug.
"""

from __future__ import annotations

from dataclasses import dataclass


class MissingPriceError(Exception):
    """Raised when no price can be resolved for a commodity."""

    def __init__(self, commodity_id: str) -> None:
        self.commodity_id = commodity_id
        super().__init__(f"No price available for commodity '{commodity_id}'")


@dataclass(frozen=True)
class PricePoint:
    """A single resolved price with its provenance.

    Attributes:
        commodity_id:       Identifier matching commodities.json.
        price_per_ref_unit: Rupiah per reference unit (per kg / litre / piece).
        source_tag:         One of "snapshot", "reference", or "user_override".
        is_stale:           True when a reference price's as_of is >3 months before period.
    """

    commodity_id: str
    price_per_ref_unit: int
    source_tag: str
    is_stale: bool = False


@dataclass(frozen=True)
class ResolvedPrice:
    """Output of PriceResolver.resolve().

    Attributes:
        commodity_id:       Identifier matching commodities.json.
        price_per_ref_unit: Rupiah per reference unit (per kg / litre / piece).
        source_tag:         One of "snapshot", "reference", or "user_override".
        is_stale:           True when resolved from a stale reference estimate.
    """

    commodity_id: str
    price_per_ref_unit: int
    source_tag: str
    is_stale: bool


def _parse_period(period: str) -> tuple[int, int]:
    """Parse "YYYY-MM" into (year, month) ints.

    Args:
        period: String in "YYYY-MM" format.

    Returns:
        Tuple of (year, month) as ints.

    Raises:
        ValueError: If the format is invalid.
    """
    parts = period.split("-")
    if len(parts) != 2:
        raise ValueError(f"period must be 'YYYY-MM', got {period!r}")
    return int(parts[0]), int(parts[1])


def _is_stale(as_of: str | None, period: str) -> bool:
    """Return True if the reference date is more than 3 calendar months before period.

    Args:
        as_of:  "YYYY-MM" string for the reference price date, or None.
        period: "YYYY-MM" string for the requested price period.

    Returns:
        True if (period_months - as_of_months) > 3, False otherwise.
        Returns False when as_of is None.
    """
    if as_of is None:
        return False
    as_of_year, as_of_month = _parse_period(as_of)
    period_year, period_month = _parse_period(period)
    months_diff = (period_year * 12 + period_month) - (as_of_year * 12 + as_of_month)
    return months_diff > 3


class PriceResolver:
    """Resolve commodity prices by priority: user_override > snapshot > reference.

    Args:
        snapshot_prices:  dict mapping commodity_id -> price_per_ref_unit (int).
                          Source: canonical price snapshot JSON for the period/province.
        reference_prices: dict mapping commodity_id ->
                          {"price_per_ref_unit": int|None, "as_of": str|None}.
                          Source: data/seed/reference_prices.json.
        user_overrides:   dict mapping commodity_id -> price_per_ref_unit (int).
                          Source: household-specific manual entries.
        period:           "YYYY-MM" — used for reference-price staleness checks.
    """

    def __init__(
        self,
        snapshot_prices: dict[str, int],
        reference_prices: dict[str, dict],
        user_overrides: dict[str, int],
        period: str,
    ) -> None:
        self._snapshot = snapshot_prices
        self._reference = reference_prices
        self._overrides = user_overrides
        self._period = period

    def resolve(self, commodity_id: str) -> ResolvedPrice:
        """Resolve the price for a commodity by priority.

        Args:
            commodity_id: Identifier matching commodities.json.

        Returns:
            ResolvedPrice with correct source_tag and is_stale flag.

        Raises:
            MissingPriceError: If no positive price can be resolved, including
                               when the only available price_per_ref_unit is None or 0.
        """
        # Priority 1: user override
        if commodity_id in self._overrides:
            price = self._overrides[commodity_id]
            if price == 0:
                raise MissingPriceError(commodity_id)
            return ResolvedPrice(
                commodity_id=commodity_id,
                price_per_ref_unit=price,
                source_tag="user_override",
                is_stale=False,
            )

        # Priority 2: snapshot
        if commodity_id in self._snapshot:
            price = self._snapshot[commodity_id]
            if price == 0:
                raise MissingPriceError(commodity_id)
            return ResolvedPrice(
                commodity_id=commodity_id,
                price_per_ref_unit=price,
                source_tag="snapshot",
                is_stale=False,
            )

        # Priority 3: reference price (only if price_per_ref_unit is not None and not 0)
        if commodity_id in self._reference:
            ref = self._reference[commodity_id]
            ref_price = ref.get("price_per_ref_unit")
            if ref_price is not None and ref_price != 0:
                stale = _is_stale(ref.get("as_of"), self._period)
                return ResolvedPrice(
                    commodity_id=commodity_id,
                    price_per_ref_unit=ref_price,
                    source_tag="reference",
                    is_stale=stale,
                )

        raise MissingPriceError(commodity_id)


def make_resolver(
    snapshot_prices: dict[str, int],
    reference_prices: dict[str, dict],
    user_overrides: dict[str, int],
    period: str,
) -> PriceResolver:
    """Create a PriceResolver from plain dicts.

    Args:
        snapshot_prices:  dict mapping commodity_id -> price_per_ref_unit (int).
        reference_prices: dict mapping commodity_id ->
                          {"price_per_ref_unit": int|None, "as_of": str|None}.
        user_overrides:   dict mapping commodity_id -> price_per_ref_unit (int).
        period:           "YYYY-MM" string for the price period.

    Returns:
        A configured PriceResolver instance.
    """
    return PriceResolver(
        snapshot_prices=snapshot_prices,
        reference_prices=reference_prices,
        user_overrides=user_overrides,
        period=period,
    )
