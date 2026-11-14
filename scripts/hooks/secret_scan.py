"""Kiro hook: scan files the agent changed for secrets. Never prints the secret itself.

Reads the hook event JSON from STDIN when present (any string value that is an existing
file path is scanned); otherwise falls back to files changed in git (tracked diff + untracked).
Exit 1 with a report on stderr when something looks like a secret.
"""
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
SKIP_NAMES = {".env.example"}
SKIP_DIRS = {".git", "node_modules", ".venv", "dist", "__pycache__", ".hypothesis"}
SKIP_SUFFIX = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".pdf", ".zip", ".lock", ".db"}
MAX_BYTES = 1_000_000

PATTERNS = [
    ("aws_access_key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("private_key", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----")),
    ("github_token", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}\b")),
    ("slack_token", re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}\b")),
    ("stripe_like_key", re.compile(r"\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{10,}\b")),
    ("anthropic_or_openai_key", re.compile(r"\bsk-(?:ant-)?[A-Za-z0-9_\-]{20,}\b")),
    ("bearer_token", re.compile(r"Bearer\s+[A-Za-z0-9_\-\.=]{24,}")),
    ("assigned_secret", re.compile(
        r"(?i)\b(api[_-]?key|secret|token|passw(?:or)?d|client[_-]?secret)\b\s*[:=]\s*['\"]?([A-Za-z0-9_\-/+=\.]{12,})")),
]
PLACEHOLDER = re.compile(r"(?i)(example|placeholder|changeme|your[_-]|xxx|dummy|fake|<.*>)")


def candidate_files(stdin_text: str) -> list[pathlib.Path]:
    paths: list[pathlib.Path] = []
    if stdin_text.strip():
        try:
            def walk(node):
                if isinstance(node, dict):
                    for v in node.values():
                        walk(v)
                elif isinstance(node, list):
                    for v in node:
                        walk(v)
                elif isinstance(node, str) and len(node) < 500:
                    p = pathlib.Path(node)
                    p = p if p.is_absolute() else ROOT / p
                    if p.is_file():
                        paths.append(p)
            walk(json.loads(stdin_text))
        except (json.JSONDecodeError, OSError, ValueError):
            pass
    if not paths:
        for args in (["git", "diff", "--name-only", "HEAD"],
                     ["git", "ls-files", "--others", "--exclude-standard"]):
            try:
                out = subprocess.run(args, cwd=ROOT, capture_output=True, text=True, timeout=20).stdout
            except (OSError, subprocess.SubprocessError):
                out = ""
            paths += [ROOT / line for line in out.splitlines() if line.strip()]
    seen, result = set(), []
    for p in paths:
        rp = p.resolve()
        if rp in seen or not rp.is_file():
            continue
        seen.add(rp)
        if rp.name in SKIP_NAMES or rp.suffix.lower() in SKIP_SUFFIX:
            continue
        if any(part in SKIP_DIRS for part in rp.parts):
            continue
        if rp.stat().st_size > MAX_BYTES:
            continue
        result.append(rp)
    return result


def scan(path: pathlib.Path) -> list[str]:
    findings = []
    try:
        lines = path.read_text(encoding="utf-8", errors="ignore").splitlines()
    except OSError:
        return findings
    for no, line in enumerate(lines, 1):
        for name, rx in PATTERNS:
            m = rx.search(line)
            if not m:
                continue
            value = m.group(m.lastindex or 0)
            if PLACEHOLDER.search(value) or PLACEHOLDER.search(line) and name == "assigned_secret":
                continue
            try:
                rel = path.relative_to(ROOT)
            except ValueError:
                rel = path
            findings.append(f"{rel}:{no}  possible {name} (value hidden, length {len(value)})")
            break
    return findings


def main() -> int:
    stdin_text = "" if sys.stdin is None or sys.stdin.isatty() else sys.stdin.read()
    findings = []
    env_file = ROOT / ".env"
    tracked = subprocess.run(["git", "ls-files", "--error-unmatch", ".env"], cwd=ROOT,
                             capture_output=True, text=True).returncode == 0 if env_file.exists() else False
    if tracked:
        findings.append(".env is tracked by git; remove it from the index and keep only .env.example")
    for f in candidate_files(stdin_text):
        findings += scan(f)
    if not findings:
        print("secret-sentry: clean.")
        return 0
    sys.stderr.write("secret-sentry: POSSIBLE SECRETS FOUND. Do not commit. Move values to .env "
                     "(git-ignored) and keep placeholders in .env.example. Never print the value.\n"
                     + "\n".join(findings) + "\n")
    return 1


if __name__ == "__main__":
    sys.exit(main())
