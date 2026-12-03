# Cukup — make your family's money enough

Cukup ("enough" in Indonesian) is a money check-up and home assistant for families. It finds where the month leaks (food prices, impulse buys, things you no longer use) and fixes it at home. Every rupiah is computed by a deterministic, tested engine from official market prices (Bank Indonesia PIHPS); the AI never calculates money.

- **Live demo (fictional family, no login):** https://cukup.bydion.id → "Try the demo family"
- **Demo video (2:05):** https://youtu.be/QRECLBgEi28
- Built spec-first with **Kiro** for Kiroween 2026 (Frankenstein category). Specs, steering and hooks are in [`/.kiro`](.kiro).

## What is in the app

| Area | What it does |
|---|---|
| Beranda | Money left this month, and a "Cek kesehatan uang" check-up: each row is one engine fact plus one existing action |
| Dapur | Recipe book with cost per cook for this household, cooking mode, weekly schedule (draft first, then save) |
| Harga & tukar | Why the menu costs more this month, and ingredient swaps (tempe for chicken saves Rp148,956 in the demo); dish names follow the swap |
| Daftar | One needs list from the saved schedule (a checklist, not a cart) |
| Uang | Budget envelopes and money left after recorded posts |
| Tunda | Wait 7 days before an impulse buy; a dropped wish is never counted as savings |
| Barangku / Jual & Berbagi | List things the family no longer uses (device-only simulation; a listing price is never income) |

## Repository layout

```
.kiro/       specs (7), steering (rules.md, money-engine.md, ...), hooks (Engine Guard, Secret Sentry)
backend/     Python engine + FastAPI API (uv, pytest, Hypothesis, ruff)
frontend/    React 19 + Vite + TypeScript + Tailwind v4 (Vitest, fast-check, Playwright)
data/seed/   commodities, recipes, reference prices, swap rules, fictional demo household
scripts/     make_demo_bundle.py (precomputes the static demo), price import, hooks
docs/        HACKATHON_LOG.md (dated build log), handoffs, submission texts
```

## Run it locally

Requirements: Python 3.12+ with [uv](https://docs.astral.sh/uv/), Node.js 20.19+.

```bash
# 1. Backend (engine + API) on http://127.0.0.1:8000
cp .env.example .env              # optional: no keys needed, the explainer defaults to templates
cd backend
uv sync
uv run fastapi dev app/main.py --host 127.0.0.1 --port 8000

# 2. Frontend on http://127.0.0.1:5173 (talks to the backend)
cd frontend
npm install
npm run dev
```

Static demo exactly like the live site (no backend needed):

```bash
uv run --project backend python scripts/make_demo_bundle.py   # regenerate frontend/public/demo-bundle
cd frontend && npm run build:demo && npx vite preview --mode demo   # http://127.0.0.1:4173
```

On Windows the same steps are wrapped in `jalankan-backend.cmd`, `jalankan-frontend.cmd` and `lihat-demo.cmd`.

## Tests

```bash
cd backend && uv run pytest && uv run ruff check .      # 479 tests incl. property-based (Hypothesis)
cd frontend && npm test && npm run lint                 # 1,413 tests incl. fast-check properties
cd frontend && E2E_BASE_URL=http://127.0.0.1:4173 npx playwright test   # 28 end-to-end tests on the static demo
```

## Rules the code follows

Money is integer rupiah computed only in `backend/app/engine/` and always tested; the LLM never calculates or invents numbers. Demo data is fictional. No secrets in git (only `.env.example`). No financial, investment or medical advice. See [`.kiro/steering/rules.md`](.kiro/steering/rules.md).

## License

[Apache-2.0](LICENSE)
