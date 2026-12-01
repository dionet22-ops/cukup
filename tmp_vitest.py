"""Temporary: run a frontend command and write its output + exit code to tmp_fe.txt (UTF-8)."""

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
out = ROOT / "tmp_fe.txt"
out.write_text("RUNNING...\n", encoding="utf-8")
cmd = sys.argv[1:] or ["npx.cmd", "vitest", "run"]
p = subprocess.run(
    cmd, cwd=ROOT / "frontend", capture_output=True, text=True, encoding="utf-8", errors="replace"
)
text = (p.stdout or "") + "\n--- stderr ---\n" + (p.stderr or "")
out.write_text(f"EXIT {p.returncode}\n{text}", encoding="utf-8")
sys.exit(p.returncode)
