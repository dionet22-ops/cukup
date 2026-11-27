"""Engine purity: no float and no framework or I/O imports in backend/app/engine/."""

from __future__ import annotations

import ast
from pathlib import Path

ENGINE_DIR = Path(__file__).resolve().parents[2] / "app" / "engine"
FORBIDDEN_IMPORTS = {"fastapi", "sqlmodel", "httpx"}


def _engine_trees() -> list[tuple[Path, ast.Module]]:
    files = sorted(ENGINE_DIR.glob("*.py"))
    assert files, f"no engine files found in {ENGINE_DIR}"
    return [(p, ast.parse(p.read_text(encoding="utf-8"), filename=str(p))) for p in files]


def _isinstance_float_names(tree: ast.Module) -> set[int]:
    """ids of `float` Name nodes used only as an isinstance() check (a guard rejecting floats)."""
    allowed: set[int] = set()
    for node in ast.walk(tree):
        if (
            isinstance(node, ast.Call)
            and isinstance(node.func, ast.Name)
            and node.func.id == "isinstance"
            and len(node.args) == 2
        ):
            allowed.update(
                id(n) for n in ast.walk(node.args[1]) if isinstance(n, ast.Name) and n.id == "float"
            )
    return allowed


def test_engine_has_no_float() -> None:
    offenders = []
    for path, tree in _engine_trees():
        guards = _isinstance_float_names(tree)
        for node in ast.walk(tree):
            if isinstance(node, ast.Name) and node.id == "float" and id(node) not in guards:
                offenders.append(f"{path.name}:{node.lineno} name 'float'")
            elif isinstance(node, ast.Constant) and isinstance(node.value, float):
                offenders.append(f"{path.name}:{node.lineno} float literal {node.value!r}")
            elif (
                isinstance(node, ast.Constant)
                and isinstance(node.value, str)
                and node.value.strip() == "float"
            ):
                offenders.append(f"{path.name}:{node.lineno} 'float' annotation string")
    assert offenders == []


def test_engine_has_no_framework_imports() -> None:
    offenders = []
    for path, tree in _engine_trees():
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                roots = {a.name.split(".")[0] for a in node.names}
            elif isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
                roots = {node.module.split(".")[0]}
            else:
                continue
            for root in sorted(roots & FORBIDDEN_IMPORTS):
                offenders.append(f"{path.name}:{node.lineno} imports {root}")
    assert offenders == []
