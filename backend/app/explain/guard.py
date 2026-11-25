"""guard.py — Number guard for explanation text (Req 8.2, 8.3).

Every number in a text must exist in the engine `facts` after normalization, otherwise the
text is rejected. Integer arithmetic only.

Normalization (patterns applied in this order; each match is blanked so later patterns do
not re-read it):
    1. Range with trailing unit   "40-50 rb"        -> both ends scaled
    2. juta                       "Rp 1,9 juta"     -> 1_900_000
    3. rb / ribu                  "46rb", "46 ribu" -> 46_000
    4. K                          "46K"             -> 46_000
    5. Rp amount                  "Rp 46.000"       -> 46_000
    6. Percent with decimals      "7,4%"            -> 740 (basis points, half-up)
    7. Percent                    "7%"              -> 700
    8. Bare integers              "50.000", "12"    -> int
Spelled-out number words ("empat puluh", "ratus", leftover "ribu"/"juta") reject the whole
text. Bare decimals such as "3,5" cannot be verified and also reject.

Allowed set = every int in `facts` (and its absolute value) plus counting numbers 0..31.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

from app.engine.money import div_round_half_up

_NUM = r"\d+(?:[.,]\d+)*"
_UNIT_RANGE = re.compile(rf"(?:Rp\s?)?({_NUM})\s?[–-]\s?({_NUM})\s?(juta|ribu|rb|[Kk])\b")
_JUTA = re.compile(rf"(?:Rp\s?)?({_NUM})\s?juta\b", re.IGNORECASE)
_RIBU = re.compile(rf"(?:Rp\s?)?({_NUM})\s?(?:ribu|rb)\b", re.IGNORECASE)
_K = re.compile(rf"(?:Rp\s?)?({_NUM})\s?[Kk]\b")
_RP = re.compile(rf"Rp\s?({_NUM})")
_PCT_DEC = re.compile(r"(\d+)[.,](\d+)\s?%")
_PCT = re.compile(r"(\d+)\s?%")
_BARE = re.compile(_NUM)

_WORD_FORM = re.compile(
    r"\b(?:nol|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|sebelas|"
    r"se(?:puluh|ratus|ribu|juta|miliar)|belas|puluh|ratus|ribu|juta|miliar|"
    r"hundred|thousand|million|billion)\b",
    re.IGNORECASE,
)

_MULT = {"juta": 1_000_000, "ribu": 1_000, "rb": 1_000, "k": 1_000}
_COUNT_LIMIT = 31


@dataclass(frozen=True)
class Extraction:
    """Numbers found in a text.

    Attributes:
        numbers:      Normalized ints (rupiah, basis points, or plain integers).
        word_form:    True if a spelled-out number word was found.
        unparseable:  True if a numeric token could not be normalized to an int.
    """

    numbers: tuple[int, ...]
    word_form: bool
    unparseable: bool


@dataclass(frozen=True)
class GuardResult:
    """Outcome of `check`.

    Attributes:
        ok:      True if the text may be shown.
        reason:  "ok", "word_form", "unparseable" or "foreign_number".
        foreign: Numbers not found in facts (empty unless reason == "foreign_number").
    """

    ok: bool
    reason: str
    foreign: tuple[int, ...] = ()


def _scaled(token: str, mult: int) -> int:
    """Scale a numeric token like "1,9" or "46" by an integer multiplier (half-up)."""
    parts = re.split(r"[.,]", token)
    if len(parts) == 1:
        return int(parts[0]) * mult
    if len(parts) == 2:
        whole, frac = parts
        return int(whole) * mult + div_round_half_up(int(frac) * mult, 10 ** len(frac))
    return int("".join(parts)) * mult  # "1.234.567": thousand separators


def _plain(token: str) -> int | None:
    """Normalize a bare numeric token, or None if it cannot be verified."""
    if re.fullmatch(r"\d+", token):
        return int(token)
    if re.fullmatch(r"\d{1,3}(?:\.\d{3})+", token):
        return int(token.replace(".", ""))
    return None


def _blank(text: str, match: re.Match[str]) -> str:
    return text[: match.start()] + " " * (match.end() - match.start()) + text[match.end() :]


def extract_numbers(text: str) -> Extraction:
    """Extract and normalize every number in `text` (see module docstring).

    Args:
        text: Explanation text.

    Returns:
        Extraction with normalized ints and rejection flags.
    """
    numbers: list[int] = []
    unparseable = False
    work = text

    def sweep(pattern: re.Pattern[str], handler) -> None:
        nonlocal work
        while True:
            m = pattern.search(work)
            if m is None:
                return
            handler(m)
            work = _blank(work, m)

    def on_range(m: re.Match[str]) -> None:
        mult = _MULT[m.group(3).lower()]
        numbers.append(_scaled(m.group(1), mult))
        numbers.append(_scaled(m.group(2), mult))

    def scaled_handler(mult: int):
        def handler(m: re.Match[str]) -> None:
            numbers.append(_scaled(m.group(1), mult))

        return handler

    def on_rp(m: re.Match[str]) -> None:
        digits = re.sub(r"[.,]", "", m.group(1))
        numbers.append(int(digits))

    def on_pct_dec(m: re.Match[str]) -> None:
        whole, frac = int(m.group(1)), m.group(2)
        numbers.append(whole * 100 + div_round_half_up(int(frac) * 100, 10 ** len(frac)))

    def on_pct(m: re.Match[str]) -> None:
        numbers.append(int(m.group(1)) * 100)

    def on_bare(m: re.Match[str]) -> None:
        nonlocal unparseable
        value = _plain(m.group(0))
        if value is None:
            unparseable = True
        else:
            numbers.append(value)

    sweep(_UNIT_RANGE, on_range)
    sweep(_JUTA, scaled_handler(1_000_000))
    sweep(_RIBU, scaled_handler(1_000))
    sweep(_K, scaled_handler(1_000))
    sweep(_RP, on_rp)
    sweep(_PCT_DEC, on_pct_dec)
    sweep(_PCT, on_pct)
    sweep(_BARE, on_bare)

    word_form = _WORD_FORM.search(work) is not None
    return Extraction(numbers=tuple(numbers), word_form=word_form, unparseable=unparseable)


def allowed_numbers(facts: Any) -> frozenset[int]:
    """Collect the numbers a text may mention.

    Args:
        facts: Engine facts (nested dict/list of str, int, bool, None).

    Returns:
        Every int in facts, its absolute value, and counting numbers 0..31.
    """
    found: set[int] = set(range(_COUNT_LIMIT + 1))

    def walk(node: Any) -> None:
        if isinstance(node, bool):
            return
        if isinstance(node, int):
            found.add(node)
            found.add(abs(node))
        elif isinstance(node, dict):
            for value in node.values():
                walk(value)
        elif isinstance(node, (list, tuple)):
            for value in node:
                walk(value)

    walk(facts)
    return frozenset(found)


def check(text: str, facts: Any) -> GuardResult:
    """Decide whether `text` only uses numbers present in `facts`.

    Args:
        text:  Candidate explanation.
        facts: Engine facts the text must be grounded in.

    Returns:
        GuardResult; `ok` is False on word-form numbers, unverifiable numbers, or any number
        not in the allowed set.
    """
    extraction = extract_numbers(text)
    if extraction.word_form:
        return GuardResult(ok=False, reason="word_form")
    if extraction.unparseable:
        return GuardResult(ok=False, reason="unparseable")
    allowed = allowed_numbers(facts)
    foreign = tuple(n for n in extraction.numbers if n not in allowed)
    if foreign:
        return GuardResult(ok=False, reason="foreign_number", foreign=foreign)
    return GuardResult(ok=True, reason="ok")
