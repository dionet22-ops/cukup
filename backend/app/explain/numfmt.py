"""numfmt.py — Integer-only number formatting for explanations.

Rupiah uses dot thousand separators in both languages ("Rp 46.000") so the number guard
has one format to normalize. Percent is derived from integer basis points.
"""

from __future__ import annotations


def format_rupiah(amount: int) -> str:
    """Format non-negative integer rupiah as "Rp 46.000".

    Args:
        amount: Rupiah, non-negative int.
    """
    return "Rp " + f"{amount:,}".replace(",", ".")


def format_percent(bps: int, lang: str) -> str:
    """Format the magnitude of basis points as a percent string.

    Args:
        bps:  Basis points (sign ignored; callers add direction words).
        lang: "id" (decimal comma) or "en" (decimal point).

    Returns:
        e.g. 2500 -> "25%", 375 -> "3,75%" (id) / "3.75%" (en), 3750 -> "37,5%".
    """
    whole, frac = divmod(abs(bps), 100)
    if frac == 0:
        return f"{whole}%"
    frac_text = f"{frac:02d}".rstrip("0")
    sep = "," if lang == "id" else "."
    return f"{whole}{sep}{frac_text}%"
