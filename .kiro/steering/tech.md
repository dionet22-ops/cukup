---
inclusion: always
---

# Tech

## Stack
- **Backend:** Python 3.12, FastAPI, Pydantic v2, SQLModel on SQLite. Package/env manager: `uv`.
- **Engine:** pure Python module `backend/app/engine/` with no I/O, no framework imports, no floats in money paths.
- **Tests:** pytest + **Hypothesis** (property-based tests for every engine invariant). Coverage target for `engine/`: 95% lines.
- **Frontend:** Vite + React 19 + TypeScript + Tailwind CSS v4, installable PWA, mobile-first (390×844 baseline).
- **AI explainer:** provider interface with a deterministic `TemplateExplainer` (default, no key needed) and an optional LLM provider selected via env (`EXPLAINER_PROVIDER`). The LLM provider is not decided yet; do not hard-code a vendor.
- **Data:** seed JSON in `data/seed/`, monthly price snapshots in `data/prices/` imported by `scripts/import_prices.py`.

## Money and units (non-negotiable)
- Money is `int` rupiah (IDR minor unit = 1 rupiah). Type alias `Rupiah = int`. Never `float`, never `Decimal` in stored values.
- Quantities are `int` in base units: grams (`g`), millilitres (`ml`), or pieces (`pcs`).
- Prices are stored as `int` rupiah per **reference unit**: per kg (1000 g), per litre (1000 ml), or per piece.
- Ratios/factors are `int` permille (1000 = 1.0). Example: child portion 500‰.
- Division uses one shared helper `div_round_half_up(numerator, denominator)` on non-negative ints. Rounding happens **per line**; totals are sums of rounded lines, so totals and breakdowns always reconcile exactly.

## AI rules
- The LLM never computes, estimates, or invents numbers. It receives an engine `facts` JSON and returns prose.
- Every LLM response passes the **number guard**: every number in the text must exist in `facts` (after normalization of "Rp 46.000", "46 ribu", "7%"). On failure → fall back to `TemplateExplainer`.
- No user PII in prompts. Prompts are versioned in `backend/app/explain/prompts/`.

## Data sources (verify before relying on them)
- data.go.id: "rata-rata harga pangan bulanan tingkat konsumen provinsi" (monthly, per province). Primary.
- Bank Indonesia PIHPS (daily, per province). Secondary; check terms/export before use.
- Ingredients not covered by official data use a seeded `reference_estimate` price, always badged as an estimate, overridable by the user.

## Commands
- Backend dev: `cd backend && uv run fastapi dev app/main.py`
- Tests: `cd backend && uv run pytest -q` (property tests: `uv run pytest -q tests/property`)
- Frontend dev: `cd frontend && npm run dev`
- Lint/format: `uv run ruff check . && uv run ruff format .` ; `npm run lint`

## Conventions
- English for code, comments, docs, commits. UI copy in Bahasa Indonesia with English demo toggle.
- Conventional Commits (`feat(engine): ...`).
- API responses that contain money include `"currency": "IDR"` and a `price_snapshot_id` for auditability.

## Shell on this machine (Windows, PowerShell 5)
- Run **one command per shell call**. Never chain with `&&` or `cd ... &&` (PowerShell 5 breaks and echoes garbage). Use the tool's working-directory option instead of `cd`.
- Prefer writing files directly over generator commands when both work.
- For long-running servers, do not start them from the agent; tell Dion the command instead.

- The agent shell already starts in the project root: never prefix commands with Set-Location/cd. Pre-approved commands (python *, npm.cmd *, Get-Content *, Get-ChildItem *, Get-Item *, Write-Output *, Start-Sleep *) only run without prompts when they are the whole command.

## Running tests (reliable on this machine)
- Run exactly: `python scripts/hooks/engine_guard.py` from the project root (one command, no pipes/redirects).
- It runs the whole backend suite and writes the full output as UTF-8 to `test_output.txt` in the project root. Read that file with the file-read tool; never rely on terminal echo.
- Fast mode for one file: `python scripts/hooks/engine_guard.py tests/unit/test_x.py` (paths relative to backend/). Use it while developing; run the full suite once at the end of each task.
- Exit code 0 = all tests passed. The Engine Guard hook runs the same script automatically after engine/test file saves.
