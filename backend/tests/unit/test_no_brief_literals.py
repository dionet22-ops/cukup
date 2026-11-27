"""polish-v2 task 3.4 (requirement 14.6): production code must not hard-code brief example numbers.

The brief examples (20503, 17577, 17550, 13971, 14821, 1300000, 148956) may only reach the screen
through Engine output or the Demo_Bundle. This scan covers ``backend/app`` and ``frontend/src``
(test files excluded) for the raw digits and their formatted forms such as ``20.503`` or
``1_300_000``.
"""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SCAN_DIRS = (ROOT / "backend" / "app", ROOT / "frontend" / "src")
SCAN_SUFFIXES = {".py", ".ts", ".tsx", ".js", ".jsx", ".json", ".css", ".html"}
BRIEF_NUMBERS = (20503, 17577, 17550, 13971, 14821, 1300000, 148956)
SKIP_PARTS = {"node_modules", "__pycache__", "dist"}


def _is_test_file(path: Path) -> bool:
    name = path.name
    return (
        ".test." in name
        or ".spec." in name
        or name.startswith("test_")
        or name == "conftest.py"
        or "__tests__" in path.parts
    )


def _pattern(number: int) -> re.Pattern[str]:
    digits = str(number)
    groups: list[str] = []
    while digits:
        groups.insert(0, digits[-3:])
        digits = digits[:-3]
    sep = r"[._,\u00a0 ]?"
    body = sep.join(groups)
    # Not part of a longer number on either side.
    return re.compile(rf"(?<!\d)(?<!\d[._,\u00a0 ]){body}(?!\d)(?![._,]\d{{3}})")


PATTERNS = {n: _pattern(n) for n in BRIEF_NUMBERS}


def _production_files() -> list[Path]:
    files: list[Path] = []
    for base in SCAN_DIRS:
        for path in base.rglob("*"):
            if not path.is_file() or path.suffix not in SCAN_SUFFIXES:
                continue
            if SKIP_PARTS & set(path.parts) or _is_test_file(path):
                continue
            files.append(path)
    return files


def test_scan_covers_production_files() -> None:
    files = _production_files()
    assert any("backend" in p.parts for p in files)
    assert any("frontend" in p.parts for p in files)


def test_patterns_match_raw_and_formatted_forms() -> None:
    assert PATTERNS[20503].search("x = 20503")
    assert PATTERNS[20503].search("Rp20.503")
    assert PATTERNS[1300000].search("1_300_000")
    assert PATTERNS[1300000].search("Rp 1.300.000")
    assert PATTERNS[14821].search("14,821")
    assert not PATTERNS[20503].search("120503")
    assert not PATTERNS[14821].search("1.14.821")


def test_production_code_has_no_brief_example_literals() -> None:
    hits: list[str] = []
    for path in _production_files():
        text = path.read_text(encoding="utf-8", errors="ignore")
        for number, pattern in PATTERNS.items():
            for match in pattern.finditer(text):
                line = text.count("\n", 0, match.start()) + 1
                hits.append(f"{path.relative_to(ROOT)}:{line}: {number}")
    assert not hits, "brief example numbers found in production code:\n" + "\n".join(hits)
