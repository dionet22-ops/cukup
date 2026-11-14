"""money.py — Rupiah type alias, integer round-half-up division, validation error.

No I/O, no framework imports. All money values are non-negative integers (IDR).
"""

# Type alias: all money values are plain ints representing Indonesian Rupiah.
Rupiah = int


class EngineValidationError(Exception):
    """Raised when a money computation receives invalid inputs.

    Examples: negative numerator, negative denominator, zero denominator.
    """


def div_round_half_up(numerator: int, denominator: int) -> int:
    """Integer division with round-half-up semantics.

    Uses the formula ``(2n + d) // (2d)`` which avoids floating-point and
    rounds exactly to the nearest integer, with ties going up (away from zero).

    Args:
        numerator:   Non-negative integer (e.g. price × quantity × portion_factor).
        denominator: Positive integer (e.g. REFERENCE_SIZE × 1000).

    Returns:
        Rounded quotient as a non-negative integer (Rupiah).

    Raises:
        EngineValidationError: If numerator < 0 or denominator ≤ 0.
    """
    if numerator < 0:
        raise EngineValidationError(
            f"div_round_half_up: numerator must be non-negative, got {numerator}"
        )
    if denominator <= 0:
        raise EngineValidationError(
            f"div_round_half_up: denominator must be positive, got {denominator}"
        )
    return (2 * numerator + denominator) // (2 * denominator)
