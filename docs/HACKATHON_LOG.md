# Hackathon Log — Cukup (Kiroween 2026)

Proof of work created during the Kiroween 2026 submission period (30 Oct – 4 Dec 2026). Newest entries at the bottom.

## 2026-11-13
- Read Kiroween rules and judging criteria; chose category **Frankenstein** + Best Startup bonus.
- Validated the problem: Nov 2026 food price spikes (PIHPS: cabai rawit merah Rp103,500/kg, +7.4% d/d) and the "downgrade lifestyle" discussion on Threads/X.
- Defined product concept "Cukup" (micro-apps: Dapur, Radar Pasar, Dompet, Tunda Dulu) on one deterministic engine.
- Wrote Kiro steering (product, tech, structure, rules, money-engine) and the `cukup-engine` spec (requirements, design, tasks). No application code yet.

## 2026-11-14
- Verified Kiro hook and steering formats against kiro.dev docs; added command hooks `engine-guard` and `secret-sentry` (+ scripts in `scripts/hooks/`).
- Created private GitHub repo `cukup` (Apache-2.0). Added `docs/MILESTONES.md` with credit budget per milestone.
- Kiro reviewed the engine requirements (10 findings, saved in `docs/reviews/`); decisions applied by Kiro to requirements/design/tasks (Req 11–13 added, change log in design.md).
- Task 0 done: data sources checked (`docs/DATA_SOURCES.md`). Bapanas monthly datasets exist (latest Jul 2026) but are marked restricted; demo will use pinned public snapshots.
- Task 1 done (Kiro spec task execution): `backend/` scaffolded with uv (FastAPI, SQLModel, pytest, Hypothesis, ruff), `/health` endpoint + 2 unit tests passing. Engine Guard and Secret Sentry hooks fired during the task.
- Learned: Kiro's agent shell on Windows PowerShell 5 garbles chained commands; added a steering rule (one command per call, no `&&`).
- Task 2 done: `engine/money.py` (integer round-half-up, no floats) + unit tests + Hypothesis property P1 (up to 10,000 examples per property). Full suite green (31 tests).
- Added a reliable test runner for Windows (`python scripts/hooks/engine_guard.py` → `test_output.txt`) after Kiro's terminal echo kept hiding results; rule added to tech.md steering.
- Task 3 done: `engine/units.py` (Commodity, RecipeLine, Recipe, SwapRule, Household dataclasses; validate_recipe; REFERENCE_SIZE map) + unit tests + Hypothesis property P2. Full suite green (60 tests).
- Task 4 (seed data) partially done: `data/seed/commodities.json` (37 entries: 21 PIHPS + 16 recipe extras), `data/seed/recipes.json` (8 dishes: telur_balado, ayam_goreng_bumbu_kuning, sambal_goreng_ayam, tumis_kangkung, tempe_orek, sayur_lodeh, sayur_asam, semur_daging), `data/seed/swap_rules.json` (10 rules), `data/seed/demo_household.json` (Sari, 2 adults + 2 children, Rp3,000,000/month, nasional province), `data/seed/reference_prices.json` (16 non-PIHPS entries, all null — awaiting Dion market prices). Task 4.1, 4.3, 4.4 complete; task 4.2 blocked on market prices. All existing tests still pass (60 green). Spec: cukup-engine / task 4.
- Task 3 done (Kiro): `engine/units.py` frozen domain types + unit-mismatch validation; suite green (60 tests).
- Real price snapshots pinned: PIHPS national average 13 Oct 2026 and 12 Nov 2026 (21 commodities, sources cited in each file).
- Task 4 mostly done (Kiro): 8 recipes, commodities, 10 swap rules, Sari demo household. 4.2 waits for Dion's own market prices for 16 non-PIHPS ingredients (no invented numbers).
- Task 5 done (Kiro): `scripts/import_prices.py` canonical snapshots with sha256-based `price_snapshot_id`; `engine/prices.py` priority resolver (user → official province → official national → reference estimate), MissingPriceError for null estimates, property P11.
- Task 6 done (Kiro): `engine/costing.py` line/recipe costing with household portion factor; properties P2/P3. **Spec caught an AI arithmetic slip:** Kiro's hand-computed expectation for telur balado (Sari household) was Rp14,823 (round per adult portion, then ×3); the engine returned Rp14,821 because design.md applies the portion factor inside each line before rounding. The test was corrected to follow the spec and documented — a concrete example of "LLM never computes money; the engine does."
- Test guard timeout raised to 170 s (Hypothesis suites run ~2 min on Windows).

## 2026-11-15

**Task 8.1 — `backend/app/engine/swaps.py`**
Implemented `SwapResult` frozen dataclass and two pure functions:
- `evaluate(recipe, rule, household, commodities, resolver) → SwapResult | None` — applies one swap rule, using `div_round_half_up` for new-qty calculation, returns `None` if the from_commodity is absent, the tag filter fails, the to_commodity is missing from the catalogue/resolver, or savings ≤ 0.
- `evaluate_all(recipe, rules, ...) → list[SwapResult]` — filters to positive-savings results only, preserving evaluation order.

**Task 8.2 — Tests**
- `backend/tests/unit/test_swaps.py` — 8 unit tests using the `telur_balado` fixture (PIHPS prices, 2026-11): applies/no-applies by tag, savings identity, zero-savings → None, absent from_commodity, missing to_commodity catalogue, evaluate_all positive filter.
- `backend/tests/property/test_swaps_property.py` — 2 Hypothesis properties (`@settings(max_examples=100)`) for P5: `savings == cost_before − cost_after` and `savings > 0` whenever a result is surfaced.

Guard: `[100%]` — 102 tests, 0 failures.

Spec: `.kiro/specs/cukup-engine/tasks.md`, tasks 8.1 and 8.2.

## 2026-11-16

**Task 9.1 / 9.2 — `backend/app/engine/planner.py`**
Implemented the full deterministic planner in a single module (~360 lines, pure Python, no floats):

- `StapleSetting` / `PlanRequest` frozen input dataclasses.
- `SlotAssignment` / `AppliedChange` / `MonthPlan` frozen output dataclasses.
- `plan(request) → MonthPlan` — full algorithm:
  1. Baseline rotation: favorites sorted by `id`, max-per-week cap per 7-day window; fallback to least-used recipe when all hit the cap.
  2. Staple cost: `div_round_half_up(price × qty_per_day × portion_factor_permille, REFERENCE_SIZE[unit] × 1000)` summed per day.
  3. Early return when `baseline_total ≤ budget`.
  4. Candidate actions: `ingredient_swap` (disruption=1, all occurrences) and `dish_replace` (disruption=2, single slot) with savings>0 filter.
  5. Sort by `(-savings_per_disruption, disruption, action_id)` using `div_round_half_up`.
  6. Greedy apply until `total ≤ budget`; feasibility and shortfall computed at the end.

**Task 9.3 — Tests**
- `backend/tests/unit/test_planner.py` — 10 unit tests using two minimal PIHPS recipes ("aa_telur_balado", "bb_cah_bawang"): baseline no-changes, all slots filled, total reconciliation, infeasible shortfall, positive savings on changes, stable rotation order, single-recipe fill, max_per_week enforcement, staple cost addition, EngineValidationError on bad inputs.
- `backend/tests/property/test_planner_property.py` — 3 Hypothesis properties (`@settings(max_examples=50)`):
  - **P6**: feasible → total ≤ budget; always len(slots) == days × slots_per_day; infeasible → shortfall == total − budget.
  - **P7**: very-high budget → zero changes (baseline within budget).
  - **P8**: higher budget → change list is a strict prefix of lower-budget list (prefix-monotone guarantee).

Guard: `[100%]` — all tests pass, 0 failures. Spec: cukup-engine / task 9.
- Tasks 7–9 done (Kiro): delta + exact driver decomposition, curated swaps (savings > 0), planner with ordered candidate actions and properties P6/P7/P8. Merged as PR #3.
- Task 10 (shopping list) started; Kiro Free 50-credit monthly limit reached mid-task. Work paused until Kiroween credits (identity check pending) or a plan upgrade.
- Tooling: guard accepts test paths for fast runs; Engine Guard hook now runs only unit tests on save (property suites at end of each task).

## 2026-11-24

- Tasks 10-16 (spec cukup-engine): reviewed and fixed `engine/shopping.py` (validation, hand-checked tests); added `engine/market.py`, `engine/budget.py`, `engine/serialize.py`; `explain/` (number guard, TemplateExplainer ID+EN, LLMExplainer stub behind EXPLAINER_PROVIDER, prompt explain_v1); `db/seed.py` loader with snapshot-id integrity check; `/api/v1` routers with 422/409 mapping; demo fixture pinned to nasional:2026-10:0e2e236f and nasional:2026-11:d85ed97f; end-to-end demo test. Properties P9, P10, P12, P13, P14 added. Full suite: 243 tests passing.
- Data: `daun_salam` dropped from sambal_goreng_ayam and sayur_lodeh (no verified price); demo favorites limited to fully priced dishes (kecap_manis still unpriced). Task 4.2 stays open until kecap_manis and daun_salam have verified prices.

## 2026-11-24 (dapur-app backend)

- Spec `dapur-app` created (requirements EARS, design, tasks); decisions recorded (lauk & sayur envelope Rp1.300.000, planner settings, 173 h/month per Kepmenaker KEP.102/MEN/VI/2004, 5 priced demo dishes).
- Task 1: node v22.23.1, npm 10.9.8 (use `npm.cmd`/`npx.cmd`; PowerShell blocks `npm.ps1`).
- Tasks 3-8: planner `baseline_total` + structured change fields (P15); `engine/dompet.py` Breathing Room (P19); `engine/tunda.py` hours of work (P16); `rank_deltas` (P17) and `monthly_impact` (P18); endpoints `/dishes/ranking`, `/swaps/monthly-impact`, `/dompet/breathing-room`, `/tunda/hours-of-work`, `GET /commodities`; user price overrides now apply to both periods in delta/movers; demo household gains envelope, income, installments, hours and plan settings; `budget.py` stubs removed. Demo plan: baseline Rp1.391.358 over the Rp1.300.000 envelope, one swap (ayam to tempe, Rp148.956) gives Rp1.242.402. Full suite: 331 tests passing.

## 2026-11-24 (dapur-app frontend, tasks 9-18)

- Frontend scaffold (Vite 7, React 19, TS strict, Tailwind v4, React Router 7, TanStack Query, zod), `jalankan-frontend.cmd` (dev, or `demo` for the offline build on port 4173).
- Opaque money types (`Rupiah`, `Bps`, `Minutes`, `Hours`) with a compile-time test that arithmetic does not compile; ESLint bans `Math.*`, `parseFloat`, `toFixed` and unwrapping money in screens and components.
- Typed API client with zod schemas, 409/422/parse/offline errors, offline fallback to `public/demo-bundle` (43 real backend responses from `scripts/make_demo_bundle.py`, guarded by a backend staleness test).
- Shared components (engine label, source badges, audit footer, missing-price sheet, original SVG icons), i18n ID/EN with banned-word check, device-only stores, app shell, 5-step onboarding with "Pakai keluarga demo", and "Bulan ini" ranking.
- Backend: `GET /recipes` lists commodity ids; fixed missing provenance badges on shopping list and market movers.
- Checks: `npm.cmd run lint` OK, `npm.cmd run build` and `build:demo` OK, Vitest 135 tests passing.
## 2026-11-25 (bento-ui task 1.5)
- Spec `bento-ui`, task 1.5: Hypothesis Properties 2 (total equals sum of once-rounded lines) and 3 (deterministic, sorted, slot-order independent) added to `backend/tests/property/test_shopping_property.py`, 100 examples each, swapped slots included. Full backend suite green.
## 2026-11-25 (bento-ui task 7.12)
- Spec `bento-ui`, task 7.12: `frontend/src/App.tsx` now routes `/app/rencana`, `minggu`, `hidangan/:recipeId`, `pasar`, `dompet`, `tunda` to the real screens (Requirements 3.2, 16.2).
- Lint cleanup: moved bar-width and days-left arithmetic out of `DetailHidangan.tsx` and `Tunda.tsx` into `frontend/src/lib/driverBars.ts` and `frontend/src/lib/coolingOff.ts`. `npm.cmd run lint` and `npm.cmd test` pass (19 files, 223 tests).

## 2026-11-25 — bento-ui task 8 (checkpoint: frontend green)
- Fixed offline demo "Mengapa berubah": `scripts/make_demo_bundle.py` now builds `/explain` facts exactly as `DetailHidangan.tsx` does (raw delta + `recipe_name` + per-driver `commodity_name`, per language), so bundle keys match the UI request. Bundle regenerated.
- Removed the `/explain` override workaround from the Detail test in `frontend/src/microapps/screens.test.tsx`.
- Backend suite, `npm run lint` and `npm test` (235 tests) green.

## 2026-11-25 — bento-ui final entry (task 10.2)
- Spec `bento-ui`, tasks 1–10: the bento-style frontend redesign is complete.
- Engine: shopping list now applies accepted swaps (Properties 2 and 3 cover total reconciliation and determinism).
- Demo bundle: regenerated with `accepted_swaps` variants and `/explain` facts that match the UI requests.
- Frontend: design tokens and shared components, landing page and routing, and the new screens Bulan ini, Rencana, Minggu, Detail hidangan, Pasar, Dompet and Tunda.
- Tests: Playwright smoke tests and touch-target tests added.
- Requirements: 20.1.
