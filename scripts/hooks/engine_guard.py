"""Kiro hook: run backend tests (unit + property) after the agent saves an engine file.

Exit 0 -> short success line is added to the agent context.
Exit 1 -> failing output goes to stderr, which Kiro sends to the agent as a hook error.
"""
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
BACKEND = ROOT / "backend"


def main() -> int:
    (ROOT / "test_output.txt").write_text("RUNNING...\n", encoding="utf-8")
    if not (BACKEND / "pyproject.toml").exists():
        print("engine-guard: backend not scaffolded yet, skipping.")
        return 0
    # The 95 percent engine coverage gate only applies to full runs; a single-file run
    # cannot cover the whole engine.
    full_run = not sys.argv[1:]
    cov_args = ["--cov=app/engine", "--cov-report=term-missing", "--cov-fail-under=95"] if full_run else []
    try:
        result = subprocess.run(
            ["uv", "run", "pytest", "-q", "-x", *cov_args, *(sys.argv[1:] or ["tests"])],
            cwd=BACKEND, capture_output=True, text=True, timeout=170,
        )
    except FileNotFoundError:
        sys.stderr.write("engine-guard: 'uv' not found on PATH. Install uv to run tests.\n")
        return 1
    except subprocess.TimeoutExpired:
        (ROOT / "test_output.txt").write_text("TIMEOUT: tests took longer than 170s\n", encoding="utf-8")
        sys.stderr.write("engine-guard: tests timed out after 170s.\n")
        return 1
    report = ROOT / "test_output.txt"
    report.write_text((result.stdout + "\n" + result.stderr).strip() + "\n", encoding="utf-8")
    if result.returncode == 0:
        last = (result.stdout.strip().splitlines() or ["passed"])[-1]
        print(f"engine-guard: {last}")
        return 0
    output = (result.stdout + "\n" + result.stderr).strip()
    sys.stderr.write("engine-guard: TESTS FAILED. Show the failure (and any Hypothesis "
                     "falsifying example) to Dion before changing code.\n\n" + output[-4000:] + "\n")
    return 1


if __name__ == "__main__":
    sys.exit(main())
