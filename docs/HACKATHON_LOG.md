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

## 2026-11-26 — polish-v2 task 1.4 (red reproduction results)

- Spec `polish-v2`, task 1.4: ran the red tests from tasks 1.1-1.3 and recorded the results. No fix was written.
- **C02 reproduced.** Command: `python scripts/hooks/engine_guard.py tests/unit/test_shopping_family_qty.py`. Fixture: 140 g, Rp99.200/kg, portion factor 3000‰. Output: `AttributeError: 'ShoppingLine' object has no attribute 'qty_family_base'` at `tests/unit/test_shopping_family_qty.py:67` (the assertion `total_qty_base == 140` passed first).
- **C01 reproduced.** Command: `npx.cmd vitest run src/microapps/dapur/BulanIni.c01.test.tsx`. Output: `Unable to find an element with the text: Sisa setelah pos yang dicatat`. The screen shows only the "Amplop lauk & sayur" tile, which is filled from breathing-room, and `/budget/impact` is never called.
- **C03 Case A: not reproduced.** Command: `npx.cmd vitest run src/state/activePlan.c03.test.ts`. Fixture: fictional plan with a suggestion that is viewed and closed without accepting. Observed: test "Case A: viewing a suggestion without accepting leaves plan total and decisions unchanged" PASSED, so preview does not change the plan today.
- **C03 Case B reproduced.** Same command and file. After accepting one of several swaps the total shows `Rp 1.162.402`, expected `Rp 1.242.402` (total implied by the accepted subset).
- **C03 Case C reproduced.** Command: `npx.cmd vitest run src/microapps/dompet/Dompet.c03.test.tsx`. Output: `expected 'CukupENDompetTukar pintar di Dapur bu…' not to match /Ganti slot\s*\d+/`, so Dompet shows the `description_id` "Ganti slot N".
- Frontend runs used `--reporter=json --outputFile` (terminal echo is garbled); the temporary `.tmp_c0*.json` files in the project root can be deleted.

## 2026-11-26 — polish-v2 task 3.1: demo bundle fails safely

- `scripts/make_demo_bundle.py` now collects every response in memory, writes them to a temporary sibling directory, and swaps it over `frontend/public/demo-bundle/` only after all requests succeeded (previous bundle restored if the swap fails).
- A failing request raises `BundleError` carrying the request key; `main()` prints the failing step to stderr and exits 1, leaving the committed bundle untouched.
- Test added: `test_failed_build_leaves_existing_bundle_unchanged` in `backend/tests/unit/test_demo_bundle.py`. `python scripts/hooks/engine_guard.py tests/unit/test_demo_bundle.py` passes (5 tests).
- The bundle itself was not regenerated (task 3.2).

## 2026-11-26 - polish-v2 task 3.4: brief numbers vs Engine numbers
- Compared the regenerated Demo_Bundle (`frontend/public/demo-bundle/`, snapshot `nasional:2026-11:d85ed97f`, previous `nasional:2026-10:0e2e236f`) with the brief examples. Every brief number equals the Engine number, so no number needed to change (requirement 14.5).

| Brief example | Engine number | Difference (Rp) | Bundle source |
|---|---|---|---|
| Menu cost increase Rp20.503 | 20503 | 0 | radar `market.total_impact` |
| Cabai keriting Rp17.577 | 17577 | 0 | radar mover `cabai_merah_keriting.impact` |
| Bawang merah Rp17.550 | 17550 | 0 | radar mover `bawang_merah.impact` |
| Telur balado Rp13.971 to Rp14.821 | 13971 to 14821 | 0 and 0 | dishes ranking `telur_balado` (`cost_prev`, `cost_now`) |
| Budget Rp1.300.000 | 1300000 | 0 | `/budget/impact` `food_envelope` |
| Ayam to tempe Rp148.956 | 148956 | 0 | swap impact `monthly_savings` (12 occurrences x 12413) |

- Added `backend/tests/unit/test_no_brief_literals.py` (requirement 14.6): scans `backend/app` and `frontend/src` (test files excluded) for 20503, 17577, 17550, 13971, 14821, 1300000, 148956 and formatted forms (`20.503`, `1_300_000`). It passes: production code has no literal. Existing frontend test files contain some of these values as golden checks and are out of the scan on purpose.
- Test run: `python scripts/hooks/engine_guard.py tests/unit/test_no_brief_literals.py`, 3 tests passed.

## 2026-11-26 — polish-v2 task 4.1: deriveActivePlan

- Spec `polish-v2`, task 4.1 (Requirement 3): new pure `frontend/src/state/activePlan.ts` derives one Active_Plan view from the `/plan` response, per-week shopping responses and `swapsStore` decisions. The displayed total is `baseline_total` minus the engine-computed savings of the accepted changes only (engine invariant `total == baseline_total - sum(savings)`), not the planner's greedy total. Accept is idempotent per `action_id`; accepted decisions the engine no longer reports are dropped.
- `Rencana.tsx` reads the total from `deriveActivePlan`. C03 Case A and Case B (`activePlan.c03.test.ts`) now pass; new unit tests in `activePlan.test.ts`. Vitest `src/state` + `src/microapps/dapur`: 21/21 passed; ESLint clean on changed files. `Dompet.c03` stays red until task 4.9.

## 2026-11-26 — polish-v2 tasks 4.1-4.10: plan lifecycle (checkpoint 4.12)

- Spec `polish-v2`, tasks 4.1-4.10 (Requirement 3): Rencana, Minggu, Dompet and Bulan ini all read one Active_Plan from `deriveActivePlan`, so totals count accepted changes only.
- C03 status: the preview part is not reproduced; the total after a partial accept is fixed; the "Ganti slot N" wording on Dompet is fixed (Dompet now lists one entry per dish with accepted swaps).
- `frontend/src/microapps/screens.test.tsx`: the Dompet case now accepts the ayam to tempe swap and expects the bundle's Rp148.956 savings and one `dompet-dish` entry.
- Checkpoint 4.12: full Vitest suite 255/255 passed (92 suites), including `Dompet.c03`, `activePlan.c03`, `BulanIni.c01`, `Rencana.activePlan` and `screens.test.tsx`. ESLint and `tsc --noEmit` results did not come back from the agent shell; IDE type diagnostics on the changed files are clean. Run `npm.cmd run lint` once more to confirm.

- 2026-11-26, polish-v2 checkpoint 4.12 lint pass: fixed tsc errors (Dompet i18n count as string, non-null fixture index in Dompet.c03.test) and ESLint `rawInt` restriction in Dompet by moving per-dish and total accepted-savings sums into `state/activePlan.ts` (`acceptedSavings`, `acceptedSwapsByDish`). tsc 0 errors, ESLint 0 errors/0 warnings, Vitest 255/255.

## 2026-11-26 — polish-v2 tasks 5.1-5.6: demo isolation (checkpoint 5.7)

- Spec `polish-v2`, tasks 5.1-5.6 (Requirement 11): the Demo_Slot is stored under separate `cukup.demo.*` keys (`frontend/src/state/demoSlot.ts`: profile, swaps, wishlist, overrides, `isDemoActive`, `enterDemo()`, `exitDemo()`), and demo values are never written to `cukup.profile.v1` or other personal keys.
- Screens read through active-slot hooks with separate React Query keys per slot; `Shell.tsx` shows the "Contoh fiktif" badge with an exit action (`DemoBadge.test.tsx`); `Settings.tsx` names the storage it will delete and leaves everything unchanged on cancel (`settings.scope.test.tsx`); Demo_Slot write failures show an error and leave personal storage unchanged.
- Property 15 (Demo_Slot actions never alter Personal_Profile storage): `frontend/src/state/demoSlot.property.test.ts`, passing.
- Checkpoint 5.7 results (run one at a time): `npx.cmd vitest run` 36 files, 266/266 tests passed; `tsc --noEmit` exit code 0, no output; `npx.cmd eslint .` exit code 0, no output. No fixes were needed.
- Cleaned up temporary output files (`.tmp_*`, `zz*`, `tmp_*`, `*_out.txt`, `*_exit.txt`) in the project root and `frontend/`; the empty `.tmp_share` folder was removed.

## 2026-11-26 — polish-v2 task 6.1: design tokens

- Spec `polish-v2`, task 6.1 (Requirement 12.1-12.5): `frontend/src/index.css` theme now uses a warm off-white page (`#f4f3f1`, HSL lightness 95%, saturation 12%), white cards, one green `#166534` for actions, savings and focus ring (white text 7.1:1), coral only for increases and warnings, graphite as neutral, no extra accent. The former blue, teal and purple tile tokens are aliases of the green; the brand gradient is green. The Bulan ini rise tile uses coral.
- Plus Jakarta Sans and the single logo (`/icons/cukup.svg`) are unchanged.
- Verification: the agent shell stopped executing commands during this task, so Vitest, tsc, ESLint and `npm.cmd run build` were not run. Editor diagnostics show no errors. To be re-run at checkpoint 6.11.

## 2026-11-27 · polish-v2 task 6.4: Rencana Decision_Card

- Engine (`backend/app/engine/planner.py`): `AppliedChange` now carries `affected_meals`, `first_day`, `last_day` (0-based plan days of the slots the change touched; a replace touches 1 slot). Unit test `test_swap_change_reports_affected_meals_and_days` in `backend/tests/unit/test_planner.py`. The demo bundle was regenerated with `backend\.venv\Scripts\python.exe scripts\make_demo_bundle.py`. The demo swap (ayam → tempe in Ayam Goreng Bumbu Kuning) reports 12 meals.
- Frontend: a new `microapps/dapur/decisionCard.ts` (`decisionCardEnabled`, `decisionCardFacts`, `planDayDate`). `Rencana.tsx` now shows the Decision_Card with the badge "Usulan · belum diterapkan", the current and new ingredient, the dish, the affected meals and period, the "Potensi hemat bulan ini" band, the total after the change, the "one change is not enough" gap, "Terima perubahan", "Tetap pakai <old ingredient>", and "Bisa dibatalkan setelah diterima". A missing fact shows "tidak tersedia" and disables accept. The accept, Batalkan and retry lifecycle is unchanged.
- Copy: "Potensi hemat" is allowed only in the key `rencana.potentialSavings` (`i18n/banned.ts` `APPROVED_PHRASES`, checked in `copy.test.ts`).
- Tests: backend `python scripts/hooks/engine_guard.py` passed (engine coverage 97.77%). Frontend `npx vitest run` passed (37 files) and `npm run lint` passed. Tests that clicked "Terima" or "Tolak" now use "Terima perubahan" or "Tetap pakai …".

## 2026-11-27 · polish-v2 task 6.6: budget bar limit marker

- Spec `polish-v2`, task 6.6 (Requirements 4.8, 4.9): the Rencana budget bar now shows a green fill up to the Cooking_Budget marker and, while over budget, a coral overrun segment beyond the marker, so the bar is never a plain 100 percent fill. Below the bar, a "Batas anggaran masak" (`rencana.limit`) label shows the budget. The overrun and balance amounts still come from `activePlan.overBudgetBy` / `activePlan.balance`. Bar positions come from `lib/envelopeBar.ts` and are layout only.
- New case in `frontend/src/microapps/dapur/Rencana.activePlan.test.tsx`. The agent shell did not execute commands during this task, so Vitest was not run. Editor diagnostics are clean. To be re-run at checkpoint 6.11.

## 2026-11-27 - polish-v2 task 6.9 (accessibility and visual rules)
- Removed the blue/teal/purple tile tokens and `TileColor` values; only green, coral and graphite remain (R12.4). Callers moved to `green`.
- Added `--color-edge` (3:1 control border) and used it on the Bulan ini "enter price" button; the black pill (`Island`) is now single-line with a 24-character dev warning (R12.6).
- `bulanini.potential` now reads "Potensi hemat bulan ini" (Dion approved) and is in `APPROVED_PHRASES`; en: "Potential savings this month".
- New `components/bento/a11y.test.tsx` (contrast of text and control tokens, focus ring, pill rule). Vitest on components, i18n, microapps and landing: 15 files, 91 tests passed. IDE diagnostics clean on all changed files; the eslint CLI output did not arrive in this shell, so it was not confirmed.

## 2026-11-27 — polish-v2 checkpoint 6.11: visual direction and layout

- Spec `polish-v2`, checkpoint 6.11: full verification of group 6 (tasks 6.1-6.9), including the runs skipped in 6.1 (build), 6.7 (suite after Rupiah branding) and 6.9 (ESLint).
- Fixes: ESLint `no-restricted-syntax` (no `parseFloat`) in `frontend/src/microapps/dapur/Rencana.activePlan.test.tsx`, marker position now read with `Number(...replace("%", ""))`; tsc TS2345 in `frontend/src/lib/driverSelection.property.test.ts` (indexed access under `noUncheckedIndexedAccess`). Both are test-only changes; no app or engine code changed.
- Results: Vitest 40 files / 283 tests passed (both edited files re-run after the fixes, 6/6), `npx tsc --noEmit` exit 0, `npx eslint .` exit 0, `npm run build` exit 0 (JS 474 kB, gzip 140 kB). Backend `engine_guard.py`: all tests passed, engine coverage 97.77% (gate 95%).
- Runs used a Python wrapper that records the real exit code, because `echo %errorlevel%` inside a one-line `cmd /c` expands before the command runs and always reported the previous value.
## 2026-11-27 - polish-v2 task 2.5 (API unit tests for the new fields)
- Spec `polish-v2`, task 2.5. New `backend/tests/unit/test_api_polish_v2_fields.py` (14 tests, fictional household and budgets): `metric` values on `/budget/impact` and `/dompet/breathing-room`, `qty_family_base` as an integer on every shopping line and equal to the portion-scaled quantity, HTTP 422 for a negative `child_factor_permille` and a negative staple quantity, `currency` on all money responses and `price_snapshot_id` on the snapshot-based ones.
- Result: `python scripts/hooks/engine_guard.py tests/unit/test_api_polish_v2_fields.py`, `test_output.txt` shows 14 passed.
- Note: `/budget/impact`, `/dompet/breathing-room` and `/tunda/hours-of-work` take caller-supplied amounts and return `currency` but no `price_snapshot_id`. Requirement 8.10 reads "every response that contains a money value", so this is a gap to decide, not changed here.

## 2026-11-27 - polish-v2 task 4.11: cross-screen consistency and recompute tests

- Added `frontend/src/state/activePlan.crossScreen.test.ts` (11 unit tests, fictional fixtures only).
- Covers: recompute after undo (including a dependent Decision the engine no longer reports being dropped), failure handling (a failing store write keeps previous Decisions and view; derive does not mutate inputs), and the same total, plan version, excess and balance on the Rencana, Minggu, Uang (Dompet) and Bulan ini derivations. Requirements 3.3, 3.6, 3.9.
- Command: `npx.cmd vitest run src/state/activePlan.crossScreen.test.ts` (in `frontend`). Result: 11 passed.

## 2026-11-27 - polish-v2 task 6.10: layout and navigation unit tests

- Added `frontend/src/app/layoutNavigation.test.tsx` (6 tests): Settings gear icon and no sun icon (R7.10), tab order Dapur/Pasar/Uang/Tunda (R6.11), safe-area class on bottom nav (R5.8), 24-character black pill limit and single line (R12.6), no mockup PNG references in `frontend/src` (R12.11).
- Command: `npx.cmd vitest run src/app/layoutNavigation.test.tsx` (in `frontend`). Result: 6 passed. No production code changed.

## 2026-11-26 — polish-v2 task 7.9: meal label helpers

- Spec `polish-v2`, task 7.9 (Requirements 9.1, 9.5, 9.6): `frontend/src/lib/minggu.ts` provides `formatMealLabel(date, mealTime, lang)` ("Sen 2 Nov · makan siang") and `isChanged(activeRecipeId, baselineRecipeId)` (true iff ids differ). Unit tests in `frontend/src/lib/minggu.test.ts`.
- Test run: the shell tool returned garbled echo and no result, so the vitest run is not confirmed. Dion should run `npx.cmd vitest run src/lib/minggu.test.ts` in `frontend`.

## 2026-11-27 — polish-v2 task 7.1: display-name fallback

- Spec `polish-v2`, task 7.1 (Requirements 7.1, 7.11): `frontend/src/lib/displayName.ts` provides `displayNameOrFallback(item, lang)`. It returns the Display_Name unchanged when present. Otherwise it turns `_` and `-` into spaces, capitalizes each word, and logs one `import.meta.env.DEV` console message per item and language. `nameOf` in `frontend/src/i18n/index.ts` delegates to it, so every screen that uses `nameOf` (Bulan ini, Rencana, Minggu, Detail, Pasar, Dompet, Onboarding, MissingPriceSheet) gets the fallback.
- Added unit tests `frontend/src/lib/displayName.test.ts` (3 passed, `npx.cmd vitest run src/lib/displayName.test.ts`). The property test is task 7.2. `minggu.ts` was not touched.

## 2026-11-20 (polish-v2 task 7.2)
- Added `frontend/src/lib/displayName.property.test.ts`: fast-check Property 12 (display-name fallback; Requirement 7.11), 100 runs, 2 tests passing.

## 2026-11-27 — polish-v2 task 7.11: "diubah" marker property test
- Spec `polish-v2`, task 7.11 (Property 14, Requirements 9.5, 9.6): added `frontend/src/lib/minggu.changed.property.test.ts` (fast-check, `numRuns: 100`). It checks that `isChanged(active, baseline)` is true iff the ids differ. Passed via `npx.cmd vitest run src/lib/minggu.changed.property.test.ts`.

## 2026-11-26 — polish-v2 task 7.10: meal label property test

- Spec `polish-v2`, task 7.10 (Property 13, Requirements 9.1, 9.3): new `frontend/src/lib/minggu.labels.property.test.ts` (fast-check, 100 runs per property). For random months 2020-2035, every day 1..last day and every meal time, `formatMealLabel` is deterministic and matches "Sen 2 Nov · makan siang" order; all (day, meal) labels in a month are distinct (id and en).
- `npx.cmd vitest run src/lib/minggu.labels.property.test.ts`: 2/2 passed. `src/lib/minggu.test.ts` confirmed: 5/5 passed. No change to `minggu.ts`.

## 2026-11-26 - polish-v2 task 7.3: Indonesian copy audit

- Spec polish-v2 task 7.3 (Requirements 7.2, 7.6, 7.7, 7.8, 7.9).
- `id.json`: "Anda" replaced by "kamu" forms (`missing.intro`, `onb.province.q`, `onb.youTyped`). Dompet screen titled "Uang" (`nav.wallet`, `dompet.title`; English "Money"). `onb.childNote` now reads as a cost assumption ("Asumsi biaya: ..."), no nutrition or health words.
- `banned.ts`: banned-word pattern now matches inflected forms of boros/irit/hemat; added `findFormalAddress` (anda, bapak/ibu) and `findHealthClaims`. "Potensi hemat" stays allowed only in `rencana.potentialSavings` and `bulanini.potential`.
- `copy.test.ts` extended; updated the "Kamu isi" string in `onboarding.test.tsx`.
- Command: `npx.cmd vitest run src/i18n/copy.test.ts src/app/onboarding/onboarding.test.tsx` (JSON reporter file): 23 passed, 0 failed.
- Not changed: English landing page names ("Dompet" in `landing/`), which is outside the Indonesian screen copy.

## 2026-11-27 — polish-v2 task 7.4: Telur Balado English name
- Spec polish-v2 task 7.4 (Requirements 7.4, 14.1).
- `data/seed/recipes.json`: `telur_balado.name_en` changed from "Spicy Scrambled Egg" to "Telur Balado — eggs in chili sauce". `name_id` unchanged.
- Regenerated the static demo bundle (`uv run --project backend python scripts/make_demo_bundle.py`); `frontend/public/demo-bundle/` now carries the new name in recipes, dish ranking, detail and the template explainer text. No numbers changed (still Rp13.971 → Rp14.821).
- Unit test fixtures that build their own `Recipe` objects with the old English name were left as is; they do not read the seed file.
- Full backend suite via `python scripts/hooks/engine_guard.py`: all passed, including `test_demo_bundle_sync.py`; engine coverage 97.77%.

## 2026-11-27 — polish-v2 task 7.6: Source_Scope label separate from profile province
- Spec polish-v2 task 7.6 (Requirements 8.1, 8.2, 8.3, 8.9).
- New `frontend/src/components/SourceScope.tsx`: shows "Sumber harga: <national average | province>, <month year>" from the API response `province` and `period`, apart from the profile province. A national average also shows the fallback statement; the phrase "di provinsimu" is gone (Pasar subtitle reworded).
- Added to Bulan ini, Rencana, Minggu, Uang, dish detail, Pasar and the onboarding dish step. Landing hero (English, bundle figures) was not changed.
- Pasar rows now show "Harga per kg" (liter or buah by base unit) and "Dampak ke biaya menu bulan ini" as two separate labelled values.
- i18n keys `scope.*` and `pasar.price*`/`pasar.impact` in `id.json` and `en.json`.
- Tests: `frontend/src/components/SourceScope.test.tsx` (5 tests, passed via `npx.cmd vitest run src/components/SourceScope.test.tsx`).

## 2026-11-27 - polish-v2 task 7.12: Minggu menu list
- Minggu menu now lists every calendar date of the plan month (1..last day) with labels from `formatMealLabel` ("Sen 2 Nov · makan siang"); no "Hari N" or slot numbers.
- Shows the active dish Display_Name and a "diubah" marker only when `isChanged(active, baseline)` (accepted replacement). Added `buildMonthDays`, `daysInPeriod`, `mealTimesFor`, `formatDayTitle` in `frontend/src/lib/minggu.ts`; i18n keys `minggu.noMeal`, `minggu.changed` (id/en); week picker shown only in the shopping view.
- Tests: unit tests in `minggu.test.ts`, updated Minggu test in `screens.test.tsx`. Requirements 9.1-9.6.

## 2026-11-27 · polish-v2 task 7.7: Audit_View and one badge per price

- Spec `polish-v2`, task 7.7 (Requirements 8.4, 8.5). The snapshot hash now shows only in the Audit_View, a card in Settings ("Sumber angka" / "Where the numbers come from"). `AuditFooter` no longer renders; it reports the snapshots to `frontend/src/state/audit.ts` and the Audit_View lists them. The hash was also removed from the offline banner and the landing footer.
- Badges: `Badge` renders one of official, estimate or yours per price. The stale marker is now `data-freshness="stale"`, so it no longer counts as a second price badge.
- i18n: new key `audit.empty` (id/en, "kamu" style, no banned words).
- Tests: new `frontend/src/app/audit.test.tsx` (hash absent on the main screens and landing, one badge per price on Badge and on every Minggu shopping line); `shell.test.tsx` and `BulanIni.test.tsx` updated. Vitest run with the JSON reporter.

## 2026-11-27 — polish-v2 task 7.8: validate and recompute price overrides

- Spec `polish-v2`, task 7.8 (Requirements 8.6, 8.7, 8.8, 8.11).
- New `frontend/src/lib/priceOverride.ts` (`validateOverride`): rejects a missing unit, a unit outside g/ml/pcs, and a price that is not a positive whole number of rupiah, with a per-field error code. No money arithmetic.
- `frontend/src/components/HargaSheet.tsx`: unit field (preselected from the commodity's base unit in Pasar and Detail Hidangan), field-level errors for unit and price, Save disabled while invalid so the saved price stays unchanged. A saved override shows ingredient, unit, original badge, original period and the "Pakai harga resmi" reset action.
- Save and reset change `profile.overrides`; the Engine queries re-run because overrides are in every query key and `user_overrides` body. The sheet waits for the active queries to settle; if any ends in an error it restores the previous overrides, shows "Pembaruan gagal. Angka sebelumnya tetap dipakai." and a "Coba lagi" retry.
- i18n keys `harga.unit*`, `harga.priceInvalid`, `harga.saved*`, `harga.original*`, `harga.updating`, `harga.updateFailed`, `harga.retry` in id/en.
- Tests: `src/lib/priceOverride.test.ts`, `src/components/HargaSheetOverride.test.tsx`; `HargaSheet.test.tsx` updated (save case stubs the recompute wait because the offline bundle has no Engine answer for that override). Vitest on these files plus `src/i18n` and `src/microapps`: 61/61 passed; full frontend suite 345/345 passed.

## 2026-11-27 - polish-v2 task 7.13: honest states

- Spec: polish-v2 task 7.13 (Requirements 13.1 to 13.5, 13.9).
- `lib/api.ts`: 10-second request timeout (`TimeoutApiError`, configurable `timeoutMs` for tests). Timeouts and `OfflineMiss` are not retried, so the error or connection message shows at once.
- `ErrorState`: timeout message, connection message for offline without cache (no money value), retry action.
- `SourceScope`: while offline, shows an offline indicator next to the price period.
- Bulan ini, Rencana, Uang, Pasar: after a failed request the previously loaded value is no longer shown as current; the error with retry replaces it. Entered inputs live in the stores and are untouched.
- i18n keys `error.timeout`, `error.loadFailed`, `offline.cachedValue` (id/en, "kamu"); offline without cache reuses the existing `error.offline` message.
- Tests: `frontend/src/components/honestStates.test.tsx` (10 tests, includes manifest validity). Manifest file unchanged.
- Results: full Vitest run 356/357 (the one failure was the old offline message text in `BulanIni.test.tsx`, fixed by reusing `error.offline`); rerun of honestStates + BulanIni + copy tests 34/34 passed.
- Not covered: Minggu and Tunda still keep earlier data on a failed refetch (not in this task's changes); real offline/PWA reconnect not tested in a browser.

## 2026-11-27 - polish-v2 task 7.5: language switching tests

- Spec: polish-v2, task 7.5 (Requirement 7.5).
- Added `frontend/src/app/languageSwitch.test.tsx` with two tests. Tunda: validation errors, helper text, labels and tab menu translate on toggle; the screen and active tab stay the same; typed input is kept in both directions. Pasar: source badges, ingredient names, section titles and an open price sheet (heading, error, helper text) translate; the sheet stays open and the invalid input value is kept.
- Each switch is asserted to finish in under 300 ms (click to translated DOM, jsdom).
- Both tests pass with no production change needed. Command: `npx.cmd vitest run src/app/languageSwitch.test.tsx`.

## 2026-11-27 · polish-v2 task 7.14: Tunda screen

- Spec `polish-v2`, task 7.14 (Requirements 13.6, 13.7, 13.8), file `frontend/src/microapps/tunda/Tunda.tsx`.
- Empty state now explains the 7-day cooling-off benefit (`tunda.empty`, id/en). No example item is added to the wishlist.
- Income missing or 0: each item shows "tidak tersedia" / "not available" (`tunda.unavailable`) in place of hours. No hours request is sent and no 0-hours figure is shown.
- Each item shows its wait end date, creation date plus 7 days (`waitEndDate` in `frontend/src/lib/coolingOff.ts`, formatted with `formatDayTitle`, key `tunda.endDate`).
- Tests: new `frontend/src/microapps/tunda/Tunda.test.tsx` (6 tests). The Vitest run of Tunda, `languageSwitch`, `screens` and `src/i18n` (copy and banned words) passed 37/37 (JSON reporter, `frontend/vt714c.json`).
## 2026-11-27 · polish-v2 task 7.15: checkpoint (copy and sources)
- Spec `polish-v2`, task 7.15. Checkpoint only, no feature code.
- Frontend: full Vitest run 363/363 passed (152 suites). `npm run lint` (tsc, eslint, i18n copy tests) is clean after three test-only type fixes: `PlanJson.period` in `screens.test.tsx`, optional chaining in `activePlan.crossScreen.test.ts`, and an unused-variable fix in `Tunda.test.tsx`.
- Backend: `engine_guard.py` full suite passed, engine coverage 97.77% (gate 95%). No Hypothesis failures.
- Removed leftover `frontend/vt*.json` and `vt_summary.txt` report files.

## 2026-11-27 - polish-v2 task 8.1 (landing hero)
- Added `frontend/src/landing/Hero.tsx`: English headline, subheadline, "Try the demo family" (links to `/app`, demo wiring is 8.6) and "See how it works" (anchor `#how`). Compact layout for 1440x900.
- Added `frontend/src/landing/Hero.test.tsx` (3 tests, passing). Not yet mounted in `Landing.tsx`; mounting is left to the integration step because `HeroGrid.tsx` still holds the old h1.

## 2026-11-27 - polish-v2 task 8.2 (landing bento cards)

- Built `frontend/src/landing/BentoCards.tsx`: exactly four cards (Monthly impact, Why it changed, One change to consider with "Potential monthly savings", Ready for the week). Values are read from the Demo_Bundle via the typed API client and only formatted, never recomputed. English only.
- If the bundle fails to load, all four cards show figure-free placeholders and "Demo figures are not available right now."; the component does not render the headline or buttons, so they stay outside it.
- Tests: `frontend/src/landing/BentoCards.test.tsx` (2 passed, `npx.cmd vitest run src/landing/BentoCards.test.tsx`). Requirements 10.9, 10.10, 10.11.
- Not yet mounted in `Landing.tsx` (hero 8.1 and 8.3 are edited by other agents).

## 2026-11-20 (polish-v2 task 8.3)
- Added landing trust strip (three required statements), the "Understand → Choose → Shop" line and a Roadmap section with a smaller heading (`frontend/src/landing/TrustSections.tsx`), wired into `Landing.tsx` below the hero. No traction, user-count, result or rubric claims. Unit tests in `TrustSections.test.tsx` (4 passing). Requirements 10.12 to 10.15.

## 2026-11-27 — polish-v2 task 8.6: wire "Try the demo family"

- Spec `polish-v2`, task 8.6 (Requirements 10.3, 10.4, 11.1). `frontend/src/landing/Hero.tsx`: "Try the demo family" is now a button that loads the demo household, calls `enterDemo()` (Demo_Slot only, no personal key touched) and navigates to `/app`; a failure shows an alert and stays on the landing. "See how it works" now points to `#steps` (the "Understand → Choose → Shop" line).
- `Landing.tsx` mounts `<Hero />` and `<BentoCards />` (side by side from 1024 px; task 8.5 refines). `HeroGrid.tsx` lost its duplicate `<h1>` (brand tile keeps the wordmark), so the page has one h1.
- Tests: `Hero.test.tsx` (demo opens with badge, personal profile unchanged, error path, steps target) and `landing.test.tsx` (one h1, hero, four cards, steps line). Vitest `src/landing`, `src/components`, `src/app/shell`: 90/90 passed.
- Note: the lower "Start with the demo family" link in `Sections.tsx` (`TryDemo`) still only links to `/app`.

## 2026-11-27 - polish-v2 8.4: conditional privacy line

- Added `PRIVACY_CLAIM_VERIFIED` (default `false`) and the gated line "No bank login. Your household data stays on your device." in `frontend/src/landing/TrustSections.tsx`. Not rendered while the constant is false.
- Added `frontend/src/landing/privacyClaim.test.ts`. It scans non-test `.ts/.tsx` files under `frontend/src` for `fetch`/`XMLHttpRequest`/`sendBeacon` calls that carry a body and reference household fields. It asserts the constant equals "no senders found".
- Scan result: 1 sender, `frontend/src/lib/api.ts`. It POSTs `householdBody` (adults, children, child_factor_permille), province, favourite recipe ids, periods and price overrides as JSON to `/api/v1/...` (ranking, delta, swaps, plan). No `sendBeacon` or `XMLHttpRequest` use exists.
- Reasoning: household composition and budget leave the device in plan requests, so the claim is NOT verified. The constant stays `false` and the line is hidden. It can be enabled only after plan computation runs on-device or the data sent no longer identifies the household.
- Requirements 10.5, 10.6. Tests: privacyClaim.test.ts and landing.test.tsx, 8 passed.

## 2026-11-27 — polish-v2 task 8.5: responsive landing

- Spec `polish-v2`, task 8.5 (Requirements 10.7, 10.8, 5.10). From 1024 px the hero sits on the left and the four cards on the right (`grid-cols-1 min-[1024px]:grid-cols-2` in `Landing.tsx`, hero first in the DOM). Below 1024 px they stack in one column.
- Overflow fixes (Tailwind classes only): grid children of the hero/cards row and of the four-card grid get `min-w-0` so long amounts or names cannot widen the column; `Hero` and `BentoCards` sections get `min-w-0`; the h1 wraps long words (`wrap-break-word`); `Tile` wraps long words; the landing container is `w-full min-w-0`; the header nav stays scrollable inside its own row (`min-w-0`). No fixed pixel widths were found in the landing sources.
- Tests: new `frontend/src/landing/responsive.test.tsx` (class-based: two columns from 1024 px with hero first, shrinkable grid children, no `w-[Npx]` or inline widths in landing sources). Vitest `src/landing` 23/23 and `src/components/bento` 26/26 passed (JSON reporter, temp reports deleted). Real viewport checks at 360 to 1440 px come in task 9.3.

## 2026-11-28 — polish-v2 task 8.7: checkpoint, landing

- Spec `polish-v2`, task 8.7: landing tasks 8.1-8.6 verified together. Frontend `npx.cmd vitest run`: 163 suites, 381 tests, 0 failures. `npm.cmd run lint` (tsc, ESLint, i18n tests) reported no errors. Backend `python scripts/hooks/engine_guard.py`: all tests passed, engine coverage 97.64%.
- No fixes were needed. Temporary report files in the project root and `frontend/` were deleted. Playwright config untouched.

## 2026-11-28 - polish-v2 task 9.1: Playwright config

- Spec `polish-v2`, task 9.1 (Requirements 15.1, 15.2): `frontend/playwright.config.ts` no longer has a `webServer` block, so Playwright starts nothing. `baseURL` is `http://127.0.0.1:5173` (the Vite dev server), overridable with `E2E_BASE_URL`. Default viewport is 390x844. Dion starts `cd frontend && npm run dev` and, in `backend`, `uv run fastapi dev app/main.py`.
- Added the `test:e2e` script to `frontend/package.json` (the existing `e2e` script is kept). `@playwright/test` was already a devDependency, so nothing was installed.
- `frontend/vitest.config.ts` already excludes `e2e/**`. Editor diagnostics on the config are clean. The agent shell output was garbled, so ESLint, tsc and Vitest were not re-run for this task. Run `npm.cmd run lint` at checkpoint 9.4.

## 2026-11-28 - polish-v2 task 9.2: Playwright smoke flow
- Spec `polish-v2`, task 9.2 (Requirements 15.1, 15.2, 3.10, 9.8, 9.9): rewrote `frontend/e2e/smoke.spec.ts` for the Demo_Slot. Flow: landing, "Try the demo family", demo badge "Contoh fiktif", Bulan ini, "Lihat perubahan" (record the Rencana total as baseline, plus the Minggu Belanja total and tempe count), "Terima perubahan", Minggu Belanja shows at least one `shop-tempe` line with "untuk keluarga" quantity, "Batalkan", then 0 tempe lines and both totals equal the baseline. Every step times out after 10 seconds. The test also asserts that `cukup.profile|swaps|wishlist|overrides.*` storage is identical before and after.
- Selectors come from `Hero.tsx`, `BulanIni.tsx`, `Rencana.tsx`, `Minggu.tsx`, `DemoBadge.tsx`.
- NOT executed against live servers: the agent does not start dev servers and none were confirmed running. Command to run later: `npx.cmd playwright test e2e/smoke.spec.ts` in `frontend`. The assumption that week 1 contains the swapped dish (tempe line) is unverified.
- Editor diagnostics on the spec are clean. `npm.cmd run lint` returned exit code -1 with garbled shell output, so its result is not confirmed; re-run at checkpoint 9.4.

## 2026-11-27 — polish-v2 task 9.3: viewport overflow checks

- Spec `polish-v2`, task 9.3 (Requirements 5.3, 5.4, 5.10): new `frontend/e2e/viewport.spec.ts`. At 360×800, 390×844, 768×1024 and 1440×900 it checks `document.documentElement.scrollWidth` and `body.scrollWidth` are at most the viewport width on the landing and on every router route (`/app`, `rencana`, `minggu`, `pasar`, `dompet`, `tunda`, `pengaturan`, plus one `hidangan/:recipeId` found from a link). App routes run in the Demo_Slot (entered with "Try the demo family"). It also asserts that `[data-money='rupiah']` elements showing Rp1.000.000 or more have `scrollWidth <= clientWidth`.
- Not executed against live servers: the frontend and backend were not running and the agent does not start them, so Playwright was not run. Editor diagnostics show no type errors in the file. `npm.cmd run lint` was started in `frontend`, but the shell echo was garbled and returned exit code -1, so I have no reliable pass result for it. Command for Dion once the servers are up: `npx.cmd playwright test e2e/viewport.spec.ts` in `frontend`.

## 2026-11-26 - polish-v2 task 9.4 (checkpoint: end-to-end specs)

- Spec: polish-v2, task 9.4. No code changes were needed.
- `npm.cmd run lint` in `frontend`: pass (`tsc --noEmit`, `eslint .` which includes `e2e/*.spec.ts`, and `vitest run src/i18n` with 17 tests).
- E2E type-check: `tsc` with a temporary tsconfig covering `e2e/` and `playwright.config.ts` exited 0. The default `tsconfig.json` includes only `src`, so e2e specs are not covered by `npm run lint` type-checking. The temp tsconfig was deleted afterwards.
- `npx.cmd vitest run`: 381 of 381 tests pass. `vitest.config.ts` excludes `e2e/**`, and no e2e spec was collected.
- Not run, by instruction: Playwright and dev servers. Playwright is covered by task 10.5.

## 2026-11-27 - polish-v2 task 10.1: backend suite

- Spec `polish-v2`, task 10.1 (Requirements 15.3, 15.5, 15.6, 14.7). Command: `python scripts/hooks/engine_guard.py` (whole command, project root). Result read from `test_output.txt`.
- Result: 385 tests passed (5 full progress rows of 72 plus 25), 0 failed, so there is no falsifying Hypothesis example. The shell tool returned an empty output and exit code -1 (known terminal echo issue), so the exit code 0 was not observed directly. The pass is taken from `test_output.txt`, which has no failure section.
- Engine coverage: TOTAL 97.64% (763 statements, 18 missed), above the 95% gate ("Required test coverage of 95% reached"). Lowest module: `prices.py` 91%. `costing.py` 98%, `delta.py` 98%, `market.py` 97%, `planner.py` 98%, `shopping.py` 97%, `swaps.py` 97%; 7 modules at 100%.
## 2026-11-27 - polish-v2 task 10.2: Python lint and format
- Spec `polish-v2`, task 10.2 (Requirements 15.3, 15.5). Commands were run in `backend`, one per call, and their output was redirected to temporary files because the shell echo was garbled. The temp files were deleted afterwards.
- First `uv run ruff check .`: 96 errors (70 E501 line-too-long, 16 F401 unused-import, 6 I001 unsorted-imports, 2 E741 ambiguous `l`, 2 F841 unused-variable).
- Fixes: `uv run ruff check . --fix` (safe fixes only) fixed 23. `uv run ruff format .` reformatted 34 files and wrapped most long lines. I fixed the last 15 by hand: split long comments and docstrings in tests, split one f-string in `app/engine/units.py`, renamed `l` to `ln` in `app/db/seed.py` and `tests/unit/test_api.py`, removed an unused `week` assignment in `app/engine/planner.py` (the expression had no side effects), and removed an unused `no_savings_snapshot` in `tests/unit/test_swaps.py`. I did not apply unsafe fixes or change any behaviour.
- Re-run `uv run ruff check .`: "All checks passed!". `uv run ruff format --check .`: "76 files already formatted", exit 0.
- Regression check after the reformat: `python scripts/hooks/engine_guard.py` passed 385 tests with 0 failures. Engine coverage is 97.63% (761 statements, 18 missed), above the 95% gate.

## 2026-11-27 - polish-v2 task 10.3: frontend lint and unit tests
- Spec `polish-v2`, task 10.3 (Requirements 15.3, 15.5). Commands were run in `frontend` as separate commands. The shell echo was garbled, so output went to temporary files and vitest JSON reports, which I read and then deleted. No code was changed.
- `npm.cmd run lint`: pass. `tsc --noEmit` printed nothing (a separate `tsc --noEmit` run also exited 0). `eslint .` printed nothing, and the `&&` chain went on to `vitest run src/i18n`, where 17 of 17 copy tests passed.
- `npx.cmd vitest run`, first run: 381 of 381 tests passed in 163 of 163 files.
- Two more full runs were made under CPU load: the first one overlapped with another vitest run and with queued lint runs. They failed 6 tests and 3 tests, a different set each time, and every failure was timing-related. The failures were the 300 ms language-switch budget in `src/app/languageSwitch.test.tsx` (measured 712 ms and 421 ms), the 5000 ms default test timeout in `src/app/onboarding/onboarding.test.tsx`, and `findBy` waits of about 1 s running out after slow renders in `Hero.test.tsx`, `HargaSheet.test.tsx`, `screens.test.tsx` and `onboarding.test.tsx`. No assertion failed on content. I did not loosen timeouts or the Requirement 7.5 budget. This is flagged as a flakiness risk on slow or busy machines.

## 2026-11-28 - polish-v2 task 10.4: frontend build and demo build

- Spec `polish-v2`, task 10.4 (Requirements 15.3, 13.9, 14.1). In `frontend`, `npm.cmd run build` (tsc --noEmit, then vite build): passed, 159 modules, built in 4.42 s, main JS 491.86 kB (144.51 kB gzip). Then `npm.cmd run build:demo`: passed, 159 modules, built in 2.47 s, main JS 490.95 kB (144.14 kB gzip). No fixes were needed.
- Terminal echo was garbled, so each build ran as a background process writing to a temp file, which was read and deleted. The exit-code line was unreadable (encoding); success is taken from tsc reporting no errors and Vite printing "built in".
- PWA manifest check: `dist/manifest.webmanifest` is valid JSON with name, short_name, start_url `/app`, scope `/`, display standalone, and four icons. All four icon files exist in `dist/icons/`, and `dist/index.html` links `/manifest.webmanifest`. `dist/demo-bundle/` is present after the demo build.

## 2026-11-27 — polish-v2 task 10.5: Playwright smoke NOT executed

- Spec `polish-v2`, task 10.5 (Requirements 15.1, 15.3, 15.4, 15.5): the Playwright smoke test (`frontend/e2e/smoke.spec.ts`) and the viewport specs were **not executed**. No pass is claimed.
- Reason: Dion chose to skip starting the servers.
- Commands to run later:
  - Backend: `uv run fastapi dev app/main.py` (in `backend`)
  - Frontend: `npm run dev` (in `frontend`)
  - Tests: `npx.cmd playwright test` (in `frontend`, with both servers running)

## 2026-11-27 - polish-v2 final entry (task 10.6)

- Spec `polish-v2`, tasks 1-10 (final verification, task 10.6; Requirements 15.4, 15.7, 15.8). Date taken from `python -c "import datetime;print(datetime.date.today())"`, whose output did not reach the shell tool, so the same call wrote it to a temporary file (2026-11-27).

**What was built**
- Engine and API: `ShoppingLine.qty_family_base` with one portion-scaled basis for quantity and cost (group 1-2); `metric` discriminators on `/budget/impact` and `/dompet/breathing-room`; `AppliedChange` meal counts and days; engine coverage gate of 95%.
- Demo bundle: fail-safe regeneration, byte-compare test, brief-literal guard, Telur Balado English name (group 3, 7.4).
- Frontend: one Active_Plan (`deriveActivePlan`) shared by Rencana, Minggu, Uang and Bulan ini (group 4); separate Demo_Slot with demo badge and exit (group 5); calmer design tokens, responsive shell, Decision_Card, budget bar marker, Bulan ini hierarchy, accessibility rules (group 6); display-name fallback, "kamu" copy audit, Source_Scope, Audit_View, price override validation, Minggu dates, honest states, Tunda screen (group 7); landing hero, four bento cards from the bundle, trust strip, responsive grid, demo wiring (group 8); Playwright config and specs (group 9).

**Commands and results**
| Command | Result |
|---|---|
| `python scripts/hooks/engine_guard.py` (backend, task 10.1) | PASS, 385 passed, 0 failed, engine coverage ~97.6% (gate 95%) |
| `uv run ruff check .` (backend, 10.2) | PASS after fixes ("All checks passed!") |
| `uv run ruff format --check .` (backend, 10.2) | PASS (76 files formatted) |
| `npm.cmd run lint` (frontend, 10.3) | PASS (tsc, eslint, i18n copy tests 17/17) |
| `npx.cmd vitest run` (frontend, 10.3) | PASS on a clean run, 381/381 tests in 163 files. FLAKY under load: runs that overlapped with other processes failed 3 to 6 tests, all timing-related (300 ms budget in `languageSwitch`, plus `findBy` waits and the 5 s default timeout in `onboarding`, `Hero`, `HargaSheet`, `screens`). No content assertion failed. Timeouts were not loosened. |
| `npm.cmd run build` (frontend, 10.4) | PASS |
| `npm.cmd run build:demo` (frontend, 10.4) | PASS |
| `npx.cmd playwright test` (frontend, 10.5) | NOT RUN. The backend and frontend servers were not started, so there is no pass to claim. `e2e/smoke.spec.ts` and `e2e/viewport.spec.ts` are written and type-checked only. |

**Findings C01 to C10**
- C01 (money cards, Req 2): fixed. Reproduced in 1.4, then fixed in 2.7 (separate `/budget/impact` and `/dompet/breathing-room` cards); `BulanIni.c01.test.tsx` passes.
- C02 (shopping quantity basis, Req 1): fixed. Reproduced in 1.4, fixed in 2.1; properties 1 and 2 plus API tests.
- C03 (plan lifecycle, Req 3): partly not reproduced, rest fixed. Preview changing the plan: NOT reproduced (Case A passed on the old code). Total after a partial accept (Case B) and "Ganti slot N" on Dompet (Case C): reproduced and fixed in 4.1-4.9.
- C04 (Decision_Card, Req 4): fixed in 6.4 and 6.6 (unit tested, Property 10). Visual fit at 390x844 not checked in a browser.
- C05 (layout and clipping, Req 5): fixed in code (6.2, 6.3, 8.5) and unit-tested by class. NOT verified in a real browser: the viewport e2e spec was not run.
- C06 (Bulan ini hierarchy, Req 6): fixed in 6.7 (Property 11). Layout hierarchy is not confirmed visually.
- C07 (language and display names, Req 7): fixed in 7.1-7.5 (Property 12, copy tests). The English landing keeps "Dompet" (outside the Indonesian screen copy).
- C08 (source scope and provenance, Req 8): fixed in 7.6-7.8 with one gap, Req 8.10 (see open decisions).
- C09 (Minggu dates and meal times, Req 9): fixed in 7.9-7.12 (Properties 13 and 14).
- C10 (landing site, Req 10): fixed in 8.1-8.6 with two caveats: the privacy line is hidden because the claim is not verified, and the lower TryDemo link is not wired. Not verified in a real browser.

**Areas not tested**
- PWA install (install prompt, installed standalone launch; only manifest JSON and icon files were checked).
- Offline reconnect (service worker behaviour and recovery when the network returns; only unit-level offline states).
- Hosting deep links (direct load of `/app/...` routes on a static host, rewrite rules).
- Playwright end-to-end smoke flow and viewport overflow checks at 360x800, 390x844, 768x1024, 1440x900 (written, never run).
- Real-browser layout, zoom at 200 percent, and touch target sizes on a device.
- The 300 ms language-switch budget and 1 s accept/undo budgets were measured only in jsdom.
- Minggu and Tunda keep earlier data after a failed refetch (noted in 7.13).

**Open decisions**
- Privacy claim not verified: `PRIVACY_CLAIM_VERIFIED=false`. Plan requests send household composition, favourites and overrides to `/api/v1`, so "Your household data stays on your device." stays hidden.
- Req 8.10 gap: `/budget/impact`, `/dompet/breathing-room` and `/tunda/hours-of-work` return `currency` but no `price_snapshot_id`, because they take caller-supplied amounts.
- The lower "Start with the demo family" link (`TryDemo` in `frontend/src/landing/Sections.tsx`) only links to `/app` and is not wired to the Demo_Slot.
- The `frontend/e2e` directory is outside `tsconfig.json` (`src` only) and is only partly covered by lint, so e2e type errors are not caught by `npm run lint`.
- Vitest timing flakiness under load: decide whether to raise per-test timeouts or keep the strict budgets.

## 2026-11-27 — polish-v2 Playwright verification (Claude, cloud workspace)
- Ran the e2e suite against the offline demo build (`vite preview --mode demo`): smoke, touch targets, and viewport checks at 360x800, 390x844, 768x1024, 1440x900.
- Fixed the smoke test: after "Terima perubahan" Bulan ini correctly hides the suggestion card, so the undo step opens `/app/rencana` directly (also checks the decision survives a reload).
- Fixed landing overflow at 360/390 px: the Market Radar island ("Curly Red Chili ▲ +12%") was nowrap; landing islands may wrap now.
- Result: 10/10 Playwright tests pass, three runs in a row.
- Landing: swap text now uses display names ("Broiler Chicken → Tempeh") instead of the engine key, and says "potential monthly savings" instead of "saved this month".

## 2026-11-27 — superapp-v1 group 1: Beranda (`/app`), tasks 1.1-1.8

- Spec `superapp-v1`, tasks 1.1-1.7 (Requirements 1.1-1.9, 2.1-2.9, 3.1-3.7, 5.1-5.7), checkpoint 1.8.
- 1.1: design tokens (cream, deep green, sage, peach/yellow, 20-24 px radii, Plus Jakarta Sans), one stroke icon set for all module and nav icons, and `DishImage` with Placeholder_Art fallback (tinted circle plus icon) on a missing file or load error.
- 1.2-1.3: `src/app/modules.ts` Module_Registry (eight modules, fixed order and statuses), `ModuleGrid` (4x2 from 360 px, "Segera" badge, status in accessible names), `SoonSheet`; Belanja tile goes to `/app/belanja`. Property 14 (registry integrity) in `modules.property.test.ts`.
- 1.4-1.5: `Beranda.tsx` (header with logo, "Keluarga Demo" in the Demo_Slot, Profil shortcut to `/app/pengaturan`; greeting; one compact hero with "Buka Dapur" and "Contoh fiktif" in demo; ModuleGrid), `clock.ts` (`ClockContext`), pure `greeting.ts` (4-10 pagi, 11-14 siang, 15-17 sore, 18-3 malam), `SectionBoundary.tsx` (per-section error boundary plus loading placeholder). Property 13 (greeting bands) in `greeting.property.test.ts`.
- 1.6: `TodayMenu.tsx` ("Menu hari ini" from the active plan, Engine cost per cook, "Estimasi belum lengkap" instead of zero, "Lihat bahan" link) and `SellCard` linking to `/app/jual`. A failing section leaves the grid and other sections usable.
- 1.7: `components/BottomNav.tsx` (Beranda, Daftar, Uang, Profil) and the `/app` routes (index and fallback render Beranda; `dapur`, `daftar`, `belanja`, `barangku`, `jual` added).
- 1.8 checkpoint: lint found two ESLint errors in `TodayMenu.tsx` (`Math.max` and a `rawInt` import, both forbidden in `src/app`). Fixed with a `reduce` for the day count and `direction(cost)` for the "no price" check. i18n keys `beranda.*` in id.json and en.json.
- Tests: frontend suites for `src/app`, `src/components`, `src/i18n`, `src/microapps/dapur` pass; ESLint clean.


## 2026-11-28 - Gep orientation and handoff (no Kiro execution resumed)

- Latest instruction from Dion: study the current state now, operate Kiro on the laptop later, and leave a handoff for Claude when its limit is available.
- Read the supplied takeover brief, visible Claude messages 4-21 through Chrome, local superapp-v1 tasks/design, steering, priority feedback, and relevant source. Inspected the native Kiro window without executing tasks.
- Kiro shows stale queued-task warning, feat/bento-ui* in the status bar, and Kiro Free 50/50 usage text (quota meaning not verified). No Reset Status/Restore/Revert/Run action taken.
- Baseline typecheck: npx.cmd tsc --noEmit failed with TS18048 at src/app/modules.property.test.ts:20:51. Not fixed in this orientation session.
- Targeted engine_guard attempt was blocked before pytest by uv interpreter-cache permission error; test_output.txt holds this latest error. No backend test pass/fail assertion claimed.
- Preliminary direct edits by Gep were specifically withdrawn after the user's clarification. No new application implementation retained; previous Claude/Kiro work preserved. API/schema diff checked empty.
- Added docs/handoff/2026-11-28_GEP_TO_CLAUDE.md and docs/handoff/PROMPT_LANJUTKAN_KIRO.md. These record verified vs historical progress, open tasks, exact validation limits, and next actions. No commit, push, merge, deploy, or Claude message sent.


## 2026-11-29 - Gep baseline fix while Kiro control is unavailable

- Dion authorized resuming Kiro with a credit guard and submission target of 3 December. Last verified bonus usage 1031.37/4000; conservative stop at 3200 used, preserving 800 credits. Reverify before a new Kiro batch.
- Task superapp-v1 1.3/1.8: modules.property.test.ts now explicitly rejects an absent regex capture before calling includes; registry assertions remain intact.
- npx.cmd tsc --noEmit: PASS, exit 0.
- npx.cmd vitest run src/app/modules.property.test.ts: PASS, 5 tests, exit 0.
- Targeted backend engine_guard retried with UV_CACHE_DIR scoped to D:/workspace/cukup-uv-cache; no completed result yet at this checkpoint. Do not claim backend pass.
- Computer Use unavailable (native pipe missing). Recovery including runtime reset failed, including after Dion reopened Kiro. No new Kiro prompt/run action sent.
- Added docs/handoff/2026-11-29_EXECUTION_CONTROL.md with batches, reserve and resume prompt. No deploy/commit/push/merge.
## 2026-11-29 - superapp-v1 task 2.8 (meal slot cards and draft editor)
- Typecheck fix: src/lib/week.property.test.ts uses a throwing `at(arr, i)` helper instead of unchecked indexing (assertions unchanged); src/state/schedule.ts copyWeek narrows `from[0]`/`to[0]` with an explicit guard.
- Finished and verified SlotCard, DishPickerSheet (bottom sheet, focus trap, Escape closes, focus returns), PortionsControl (1..20, 44 px), "Salin minggu lalu", DraftBar (Engine impact via /schedule/cost with compare_to, Simpan jadwal / Buang perubahan) in Dapur.tsx. Edits go to the Draft_Schedule of the active slot; top totals read the Saved_Schedule.
- npx.cmd tsc --noEmit: RC 0. ESLint on src/microapps/dapur, src/state, src/lib: RC 0.
- Vitest (schedule, schedule.property, src/lib, src/microapps/dapur, src/i18n): 29 files, 281 tests passed, including Dapur.editor.test.tsx (16 tests) and copy.test.ts.

## 2026-11-29 - superapp-v1 group 2: Dapur (tasks 2.1-2.10), checkpoint 2.10

- Spec `superapp-v1`, tasks 2.1-2.9 (schedule costing engine, `/schedule/cost`, `/schedule/needs`, `/budget/remaining`, schedule store and week helpers, Dapur screen with budget and calendar, slot cards and draft editor, Saved_Schedule wiring and demo bundle), checkpoint 2.10. Task 2.8 details are in the entry above.
- Backend: `python scripts/hooks/engine_guard.py` returned code 0 (captured by a temporary wrapper; the script does not write its own exit code to `test_output.txt`). `test_output.txt` shows 452 test dots and no F or E. The `-q` run prints no "N passed" summary line, so 452 is counted from the progress lines (6 x 72 + 20). Engine coverage 98.14% (gate 95%), `app/engine/schedule.py` 99%.
- Frontend: `npx.cmd tsc --noEmit` code 0. `npm.cmd run lint` (tsc + ESLint + `vitest run src/i18n`) code 0, i18n 1 file, 17 tests passed. Full `npx.cmd vitest run` code 0: 74 files, 510 tests passed. A "HTTP 404" stderr trace in `onboarding.test.tsx` is console output from a passing test.
- No test, type or lint fixes were needed in this checkpoint.
- Known gaps: `Rencana.tsx` is not wired to the Saved_Schedule (it only shows month-plan and swap data). Demo schedule dates are fixed at 2026-11-02..08, so "Menu hari ini" in the demo is empty outside those dates. The per-dish demo bundle slot uses 2026-11-02 siang.

## 2026-11-28 — superapp-v1 group 3 (tasks 3.1-3.4): detail menu

- Spec `superapp-v1`, tasks 3.1-3.3, checkpoint 3.4.
- 3.1: dish detail (`/app/hidangan/:id`) shows per-ingredient costs from the Engine `/schedule/cost` response (one slot, chosen portions). Fixed the demo-day label (the gap left by 2.9). `scripts/make_demo_bundle.py` now covers portions 1..20; the demo bundle has 158 responses.
- 3.2: "Sudah punya" toggle per recipe and commodity, stock confirmation dialog, and a shared `needsQuery` with `staleTime: Infinity`.
- 3.3: Property 9 (stock subtraction needs confirmation) in `frontend/src/microapps/dapur/stockConfirm.property.test.ts`, 4 tests.
- Frontend checks: `vitest run src/microapps/dapur src/state src/app src/lib src/i18n` rc 0, 58 files and 521 tests passed. `npm.cmd run lint` (tsc, eslint, i18n tests) rc 0, i18n 17/17 passed.
- Backend checks via `engine_guard.py` (each rc 0): `test_api_schedule.py` 27 passed, `test_demo_bundle.py` 5, `test_demo_bundle_sync.py` 1, `property/test_schedule_property.py` 7.
- Remaining gaps: confirmed stock subtraction lives only in the query cache and is lost on reload. The dialog was not checked visually at 390 px. A test logs a warning about a missing id display name for "telur". The Rencana summary is still pending.
- Shell note: direct commands returned exit -1 with garbled output twice; the checks were run through a temporary Python runner (since deleted).

## 2026-11-30 - superapp-v1 group 4 (tasks 4.1-4.3): Daftar and Rencana saved schedule

- Task 4.1, Daftar: items are grouped by the new `category` field returned by `GET /commodities`. Checks are kept per `weekStart:commodityId` and are not purchases. A confirmed stock subtraction is persisted per slot, keyed by `savedAt`, so it survives a reload and is invalidated by a new "Simpan jadwal". Demo and personal state are stored separately and the demo state is cleaned on demo exit.
- Task 4.2, Minggu and Rencana: the Minggu shop view renders the same needs query when a Saved_Schedule exists. The Rencana "Jadwal tersimpan" card is additive; the swap flow is untouched.
- External evidence supplied by the owner on 2026-11-30: `npx.cmd vitest run src/microapps/dapur src/microapps/screens.test.tsx src/i18n` passed (15 files, 128 tests, exit 0). `npm.cmd run build` passed (exit 0, tsc clean, Vite success, chunk warning at 569 kB).
- Orchestrator re-runs: the same 15 files / 128 tests passed. The wider run `src/microapps/dapur src/state src/app src/lib src/i18n src/microapps/screens.test.tsx` passed (62 files, 555 tests, rc 0). Build rc 0.
- Task 4.3 lint: `npm.cmd run lint` first failed with one error: `Rencana.savedSchedule.test.tsx` imported `rawInt` (no-restricted-imports, only `src/lib` may unwrap money). Fixed by passing the already-typed `expected.data.total` to `formatRupiah`; the assertion is unchanged and no eslint-disable was added. Re-run: `npm.cmd run lint` rc 0 (tsc, ESLint, i18n tests 17/17). `Rencana.savedSchedule.test.tsx` 7/7 passed, rc 0.
- Backend full suite for group 4 (changed `GET /commodities` and the demo bundle): not confirmed in this run. `python scripts/hooks/engine_guard.py` had not finished after about 10 minutes (`test_output.txt` still read `RUNNING...`), so there is no return code and no coverage figure.
- Remaining gaps: (a) with no Saved_Schedule, the `/app/minggu` shop view keeps the old plan-based list while `/app/daftar` shows an empty state, so Requirement 13.6 is met only when a schedule exists. (b) The demo bundle has no request with `owned`, so in demo a confirmed subtraction shows the OfflineMiss message. (c) The Rencana card has no 390 px render test, and the 44 px target is a class-name check. (d) Tests print displayName fallback warnings.

## 2026-11-30 — superapp-v1 group 5: Tunda (tasks 5.1-5.4)

- Task 5.1: a wish can carry an optional product link. `parseProductLink` (`frontend/src/lib/productLink.ts`) accepts http and https only. `state/wishlist.ts` gains a `status` field (`saved`, `cooling`, `evaluate`, `planned`, `postponed`, `dropped`). Old stored items without the field are normalized in memory only; nothing stored is rewritten or deleted.
- Task 5.2: Property 10 (product link validation, `productLink.property.test.ts`) and Property 11 (dropped wishes are not savings, `wishlist.property.test.ts`).
- Task 5.3: the detail view shows the link with `target="_blank"` and `rel="noopener noreferrer"`, fetches no metadata or price, and shows no verified mark. The flow is save, 7-day cooling-off, then evaluation with "Tetap rencanakan", "Tunda lagi" and "Tidak jadi". Dropped wishes are excluded through `countedSavings`. Hours of work come from the Engine only when an income is set; otherwise the screen shows "belum tersedia".
- Task 5.4 checkpoint, run once from one runner (no feature code changed):
  - `npx.cmd vitest run src/microapps src/state src/app src/lib src/i18n`: 68 files passed, 1 failed; 608 tests passed, 1 failed (609); rc 1. The one failure was `src/app/onboarding/onboarding.test.tsx` "requires steps 1 to 4 and allows skipping step 5", which timed out at 5000 ms (5436 ms) while the whole suite ran under load. It is not a Tunda file.
  - Re-run of that file alone: `npx.cmd vitest run src/app/onboarding/onboarding.test.tsx` passed 6/6 (the test took 3040 ms), rc 0. No test or timeout was changed.
  - Tunda files in the full run all passed: `Tunda.test.tsx` 10, `TundaDetail.test.tsx` 15, `productLink.test.ts` 11, `productLink.property.test.ts` 5, `wishlist.test.ts` 9, `wishlist.property.test.ts` 3.
  - `npm.cmd run lint` (tsc, ESLint, i18n tests 17/17): rc 0.
  - `npm.cmd run build` (tsc, Vite 187 modules): rc 0, chunk-size warning at 579 kB.
- Remaining gaps: (a) in demo mode (task 14.9), hours of work for wishes added in demo mode show the OfflineMiss message, because wish IDs and prices are free-form and not in the bundle. (b) The app has no visible savings total, so excluding dropped wishes is enforced by `countedSavings` and by the count and hours request only. (c) "Tunda lagi" overwrites `createdAt`, so the original save date is lost. (d) The existing `Tunda.test.tsx` typing tests, and the onboarding test above, can hit the 5000 ms timeout when the machine is under load. (e) The backend full suite was not re-run in this group: a stale guard run left `test_output.txt` at `RUNNING...`. The last confirmed full run was task 4.1 (rc 0, coverage 98.28%). Group 5 changed no backend code.
## 2026-11-30 - superapp-v1 batch 1 fixes (docs/handoff/2026-11-30_BATCH1_FIXES.md items 1-7)
- Item 1, portions double-count (money, data fix only): the Engine formula is unchanged. `data/seed/demo_household.json` demo schedule portions set to 1 (one family meal per cook, was 4 and 5). New slots already defaulted to 1. Portions are labelled as a multiple of the family meal: "{n}× porsi keluarga (2 dewasa, 2 anak)" in Beranda and SlotCard, "{n}× porsi keluarga" in PortionsControl, "Estimasi untuk {n}× porsi keluarga" in the dish detail, "total {n}× porsi keluarga" in the Dapur and Rencana saved-schedule notes. Demo bundle regenerated with `scripts/make_demo_bundle.py` (Engine output). New backend test `tests/unit/test_demo_portions.py`: every demo slot uses portions 1 and its `/schedule/cost` cost equals the dish's family cost from `/dishes/cost`. Frontend tests that hardcoded the old demo total now read it from the bundle.
- Item 2, demo date anchor: new `frontend/src/app/today.ts` (`DEMO_TODAY = 2026-11-02`, `useToday`). Dapur opens on the demo day in demo mode with the label "Hari demo: 2 November 2026 (contoh)"; Beranda "Menu hari ini" uses the same hook. Personal mode keeps the real clock. Daftar is not date-dependent (it lists the whole Saved_Schedule by week).
- Item 3, Daftar vs Minggu (Req 13.6): the Minggu shop view always renders `NeedsListBody`, the same component and query as `/app/daftar`. With no Saved_Schedule both show the same empty state with the CTA "Atur jadwal di Dapur". The plan-based `/plan/shopping-list` view and its week picker were removed from Minggu. The Rencana swap/undo flow is unchanged.
- Item 4, demo stock confirmation: the request space with `owned` is open-ended, so in demo mode "Kurangi dari daftar" shows "Dalam mode demo, pengurangan stok hanya contoh untuk [items]." with no quantities and sends no `owned` request. Test added in `stockConfirm.test.tsx`.
- Item 5, Tunda lagi: `createdAt` is kept; a new optional `coolingStartedAt` holds the start of the current 7-day window (`coolingStart()` falls back to `createdAt`; old items are migrated in memory only). The detail shows "Disimpan 2 Nov · tunggu sampai 16 Nov". Tests updated in `wishlist.test.ts` and `TundaDetail.test.tsx`.
- Item 6, UX: (a) the Beranda header (second logo and "Keluarga Demo") was removed; the app shell header is the only one. (b) the shell settings icon is now a cog outline (the old `IconGear` looked like a sun). (c) the "telur" fallback warning came from test fixtures using a non-existent commodity id; fixtures now use the catalogue id `telur_ayam_ras`, which already has id/en names. (d) Tunda link hint reworded to "Tautan hanya disimpan di perangkat ini. Cukup tidak mengambil harga dari toko." (en equivalent).
- Item 7, checkpoint 6.3 evidence:
  - Backend: `python scripts/hooks/engine_guard.py tests/unit/test_demo_portions.py` 2 passed. `python scripts/hooks/engine_guard.py tests/unit` after the bundle regeneration: `test_output.txt` shows 399 tests, all passed, no failures (this includes `test_committed_bundle_is_up_to_date`). The terminal did not show a return code.
  - Frontend: NOT verified. `npx.cmd vitest run` (full and scoped) was started three times; the agent shell returned no output, and the redirected output file stayed empty or at `RUNNING...`. There is no test count and no return code. `npm.cmd run lint` and `npm.cmd run build:demo` were not run.
  - Task 6.3 stays `[-]`: there is no frontend evidence.
- Remaining gaps: (a) frontend tests, lint and build:demo must be run by the owner: `npx.cmd vitest run`, `npm.cmd run lint`, `npm.cmd run build:demo` in `frontend/`. Test files changed: Dapur.editor, Dapur, DishIngredients, stockConfirm, demoSchedule, Rencana.savedSchedule, Daftar, Minggu.needs, screens, audit, wishlist, TundaDetail, scheduleApi. (b) The Minggu tests that checked swapped quantities in the plan-based list were replaced, because that view no longer exists. Swap effects on the shopping list are now visible only through a Saved_Schedule. (c) Playwright smoke and touch-target specs still expect the old /app (group 9). (d) Agent temp files to delete: `tmp_edit.py`, `tmp_grep.py`, `tmp_sum.py`, `tmp_tail.py`, `tmp_vitest.py`, `tmp_fe.txt` in the repo root.

## 2026-11-30 - batch 1 independent verification (orchestrator, cloud copy of the working tree)
- Frontend `npx vitest run` first run: 86 files passed, 1 failed; 713 passed, 1 failed; rc 1. `Beranda.test.tsx` still asserted a "Profil" link that item 6a intentionally removed (Profil lives in the shell Bottom_Nav, covered by `shell.test.tsx`). Assertion changed to check that Beranda has no second Profil link.
- `npm run lint` first run rc 2: TS2554 in `stockConfirm.test.tsx` (the offline fetcher takes one argument). Changed `bundled(url, init)` to `bundled(url)`; the test logic is unchanged.
- Re-run after both test-only fixes: vitest 87 files, 714 tests passed, rc 0. `npm run lint` rc 0. `npm run build:demo` rc 0 (chunk-size warning only).
- Backend `uv run pytest` rc 0 (458 tests, includes `test_demo_portions.py` 2 passed). `ruff check` rc 0, `ruff format --check` 82 files clean.
- Playwright against `vite preview --mode demo`: 8 passed, 2 failed (`smoke.spec.ts`, `touch-targets.spec.ts`), rc 1. Both still expect the old /app flow; they are group 9 work.
- Screens at 390 px in demo: Dapur opens on 2 Nov 2026 with the demo label; Telur Balado Rp14.821 and Sayur Lodeh Rp18.421 per cook at 1x family portion; plan estimate Rp261.053 (Engine output from the bundle); Beranda has one header and the settings cog.
- Task 6.3 marked done on this evidence.
## 2026-11-30 - superapp-v1 group 7 (tasks 7.1 to 7.5): Barangku and Jual & Berbagi, device-only prototype
- Built (frontend only, no backend change): `microapps/barangku/model.ts` (slot-aware stores `cukup.barangku.v1`, `cukup.listings.v1` and demo twins, pure `addItem`, `publishListing`, `transition`, `parseListingPrice`, `listingFields`), `photos.ts` (IndexedDB `cukup-photos`, session-only fallback with a visible message, image only, max 5 MB, never uploaded), `SimulationNotice.tsx` ("Simulasi di perangkat ini — belum terlihat oleh orang lain" plus a "Contoh" badge on every screen), `Barangku.tsx` (list, add by name, empty state), `Jual.tsx` (pick item, Jual or Gratis, condition and local photo, preview, "Terbitkan", then manual Dipesan and Diserahkan), `ListingCard.tsx` (one renderer for preview and published card). Routes `/app/barangku` and `/app/jual` now render these screens instead of `SoonPage`. Registry: Barangku and Jual & Berbagi are `available`. Demo isolation: demo keys are cleared in `clearDemoData`, demo photos are deleted on exit, the personal Settings reset also deletes personal listing photos.
- Rules kept: a Listing price is only a typed integer shown as "Harga tawaran ... bukan uang yang diterima"; no Uang, savings, wishlist or metrics file references the Barangku model (checked by a test on their source). No child name, address or location field. No marketplace, payment, chat, delivery or partner call.
- Tests added: `model.test.ts` 15, `photos.test.ts` 4, `Barangku.test.tsx` 10, `listing.property.test.ts` 4 (Property 16), `demoIsolation.superapp.property.test.ts` 2 (Property 17). Existing tests adjusted for the registry flip, assertions not loosened: `ModuleGrid.test.tsx` (new case for the two links), `shell.test.tsx` (Belanja page plus real Barangku and Jual screens), `TodayMenu.test.tsx` (the tile and the sell card are now two links to /app/jual). The R12.11 "no mockup PNG" test was not changed; the new tests use `image/webp` and `foto.webp`.
- Checkpoint 7.5 evidence. The agent shell always reports `Exit Code: -1` and garbles the echo, so there are no usable return codes; results below come from output redirected to files in `frontend/` and read with the file tool.
  - `npx.cmd vitest run src/microapps/barangku src/state/demoIsolation.superapp src/state/demoSlot src/state/demoSchedule src/i18n src/app` (redirected to `vitest_7.txt`): first run 22 files, 136 passed, 3 failed (R12.11 PNG string in the new tests, `shell.test.tsx` expecting `soon-page`, `TodayMenu.test.tsx` expecting one Jual link). After the test fixes (`vitest_7b.txt`): 22 files passed, 139 tests passed.
  - `npm.cmd run lint` (`lint_7.txt`): tsc passed, ESLint reported 2 errors (no-restricted-syntax, `Math.*` in `Jual.tsx` and `listing.property.test.ts`). Fixed without changing logic. Re-run (`lint_7b.txt`): tsc and ESLint clean, i18n `copy.test.ts` 17 of 17 passed.
  - Because `Jual.tsx` and the property test changed after the 139-test run, the same vitest command was run again (`vitest_7c.txt`): 22 files passed, 139 tests passed.
  - `npm.cmd run build:demo` (`build_demo_7.txt`): tsc passed, Vite built 193 modules, "built in 3.17s", only the chunk-size warning (598.89 kB).
  - Not run in this group: backend suite (no backend change), full `npx.cmd vitest run`, `npm.cmd run build`, Playwright.
- Remaining gaps: (a) Barangku items cannot be deleted from the list (not in the task). (b) Photos in IndexedDB are not shown in demo bundles. (c) Strings `modules.barangku.soon` and `modules.jual.soon` and `SoonPage.tsx` are now unused; `barangku.storeError` is unused. (d) Agent output files to delete: `frontend/vitest_7.txt`, `vitest_7b.txt`, `vitest_7c.txt`, `lint_7.txt`, `lint_7b.txt`, `build_demo_7.txt`. `build:demo` rewrote `frontend/dist`.

## 2026-11-30 - group 7 independent verification (orchestrator, cloud copy of the working tree)
- Full `npx vitest run`: 92 files, 750 tests passed, rc 0. `npm run lint` rc 0. `npm run build:demo` rc 0.
- Playwright against `vite preview --mode demo`: 8 passed, 2 failed (`smoke.spec.ts`, `touch-targets.spec.ts`), rc 1; unchanged from batch 1, group 9 work.
- Screens at 390 px in demo: `/app/barangku` and `/app/jual` render with the "Contoh" simulation notice and empty states. Gap for the demo video: the demo family has no Barangku items, so the flow starts empty.
## 2026-11-30 - group 8: states, accessibility, copy, responsive e2e (superapp-v1 8.1 to 8.4)
- 8.1 States audit. Beranda sections, Dapur, Daftar (loading, error with retry, offline message, incomplete estimate, empty), Tunda and Belanja already had their states and tests from groups 1 to 6; no gap found there. Barangku and Jual are device-only: empty states exist and neither makes a network call. Added `src/app/states.superapp.test.tsx` (3 tests): with a fetch that always fails, Belanja, Barangku and Jual render their empty or closed state, show no rupiah figure and make 0 requests.
- Extra (a), demo seed: `DEMO_SAMPLE_ITEMS` in `microapps/barangku/model.ts` (Kereta bayi, Sepeda anak, Penanak nasi, fictional, `sample: true` on the item schema). `enterDemo` writes them to `cukup.demo.barangku.v1` only and sets `demoBarangkuStore`; a write failure rolls back with the other demo keys. Barangku and the Jual item picker show the existing "Contoh" label (`simulation.badge`) for them. The personal store and personal keys are not written. `exitDemo` removes them as before. Tests (5, in `Barangku.test.tsx`): seed goes to the demo key only and personal key is unchanged, the screen shows 3 "Contoh" badges, Jual offers a sample item, re-entering the demo re-seeds and exit removes, personal mode still shows the empty state. Property 17 (demo isolation) still passes.
- Extra (b), cleanup: removed `modules.barangku.soon`, `modules.jual.soon` and `barangku.storeError` from `id.json` and `en.json`. `SoonPage.tsx` was kept on the orchestrator's instruction (no file deletions in this group). Its key `soonPage.back` was kept because the file still uses it and tsc types the keys.
- 8.2 Accessibility and copy. Global `:focus-visible` outline exists in `index.css`; controls use `min-h-11`. Changed the Barangku name input and the Jual price input border from `border-line` to `border-edge` (3:1 control border token). No new i18n strings were added, so the banned-words check (`vitest run src/i18n`, part of lint) is unchanged and passes. The listing price stays labelled "bukan uang yang diterima".
- 8.3 Playwright specs written, NOT run (the orchestrator runs e2e in the cloud). `e2e/viewport.spec.ts`: app routes now include `/app/dapur`, `/app/daftar`, `/app/tunda`, `/app/belanja`, `/app/barangku`, `/app/jual` at 360x800, 390x844, 768x1024, 1440x900, no horizontal overflow. `e2e/touch-targets.spec.ts` rewritten: it still drove the old onboarding ("Bulan ini" heading, Selesai) and now enters the demo via "Try the demo family", then checks 44 px targets and no overflow on `/app`, `/app/dapur`, `/app/daftar`, `/app/tunda`, `/app/belanja`, `/app/barangku`, `/app/jual` at the four viewports, plus the landing.
- 8.4 Checkpoint evidence (output redirected to files in `frontend/`, read with the file tool; shell returns Exit Code -1):
  - `npm.cmd run lint` (`lint_output.txt`): tsc and ESLint produced no errors and the chained `vitest run src/i18n` ran: 1 file, 17 tests passed.
  - `npx.cmd vitest run` (`vitest_output.txt`): 93 files, 758 tests passed (was 92 and 750: +1 file, +8 tests).
  - Not run: Playwright, `build`, `build:demo`, backend suite (no backend change). No dev server started.
- Files to delete by hand: `frontend/lint_output.txt`, `frontend/vitest_output.txt`.
- Remaining: `SoonPage.tsx` is unused (imports not checked by search; tsc still passes with it present). Barangku items still cannot be deleted from the list.

## 2026-11-30 - group 8 independent verification (orchestrator, cloud copy of the working tree)
- Full `npx vitest run`: 93 files, 758 tests passed, rc 0. `npm run lint` rc 0. `npm run build:demo` rc 0.
- Playwright against `vite preview --mode demo` (first run of the 8.3 specs): 16 passed, 1 failed, rc 1. The updated viewport and touch-target specs pass at all four viewports. The one failure is `smoke.spec.ts` (old /app flow), which is task 9.1.
- Demo `/app/barangku` at 390 px shows the three fictional items (Kereta bayi, Sepeda anak, Penanak nasi), each labelled "Contoh".
- Orchestrator denied two agent actions: deleting the untracked `SoonPage.tsx` (kept in place) and a PowerShell rewrite of tasks.md; tasks 8.1 to 8.4 were marked done here on the evidence above.

## 2026-11-30 - superapp-v1 group 9 (tasks 9.1, 9.2): Playwright flows

- 9.1: rewrote frontend/e2e/smoke.spec.ts for the new main flow: landing, Try the demo family, Beranda (demo badge, Menu hari ini, Hari demo 2 November 2026), Buka Dapur (Tiga angka dapur, Estimasi rencana, 3 slot cards, 2 filled with 1x porsi keluarga), Daftar (needs list of the saved demo schedule), then the Rencana Terima perubahan / Batalkan check on /app/rencana (still routed). The personal-storage-unchanged check is kept.
- 9.2: added frontend/e2e/superapp.spec.ts: Belanja closed page on 5 paths (Segera, no button, no Rp, one link to Daftar); Tunda (https link wish, Masa tunggu and 7 hari lagi, Tidak jadi after a controlled clock moves 8 days and is not counted; invalid link keeps input); Barangku/Jual (3 Contoh items, simulated listing, price labelled not money received).
- npm run lint passed (tsc, eslint, copy tests). Playwright not run here; the orchestrator runs e2e in the cloud.
- Follow-up: smoke.spec.ts adds a Dapur editing test tagged @backend (other day, Lihat bahan, Ganti menu as draft, Simpan jadwal, estimate and Daftar change, personal storage unchanged); it needs the live backend because the demo bundle has no compare_to or edited-schedule answers. superapp.spec.ts adds a wish saved with no link. Lint passed.

## 2026-11-30 - group 9 independent verification (orchestrator, cloud copy of the working tree)
- Demo build (`npm run build:demo`, `vite preview --mode demo`): Playwright 26 passed, 1 failed, rc 1. The failure is the new `@backend` test (Dapur draft -> Simpan jadwal -> Daftar), as expected: the offline bundle cannot price a changed schedule.
- Live build (`uvicorn app.main:app` on 127.0.0.1:8000, `npm run build`, `vite preview` with the /api proxy): Playwright 27 passed, rc 0.
- Before the extra test: full vitest 93 files / 758 tests rc 0, lint rc 0, build rc 0, build:demo rc 0, backend pytest rc 0, ruff check rc 0, ruff format --check clean.
- Product gap found: in the static demo, "Ganti menu" shows "Perlu koneksi untuk data ini." in the draft bar, so the core edit-and-save flow needs the live backend. Decision needed before submission: deploy the backend with the app, or precompute single-slot swaps of the demo schedule in the demo bundle (Engine output, generated by `scripts/make_demo_bundle.py`).

## 2026-12-01 - offline demo: single-slot schedule edits precomputed in the demo bundle (superapp-v1, demo bundle / task 2.9 follow-up)
- Owner decision: judges get the static demo build, so "Ganti menu" + "Simpan jadwal" in Dapur must work offline. Fixed in the bundle, not the UI; the frontend still only formats Engine integers.
- `scripts/make_demo_bundle.py`: new `single_slot_variants()` builds every schedule that differs from the demo Saved_Schedule in one slot (each of the 14 slots swapped to each of the 7 other dishes the picker lists at the slot's portions, plus portions +1; -1 is invalid at 1). 112 variants, each with the three requests the frontend sends: draft impact (`/schedule/cost` with `compare_to`), cost of the new saved schedule and its `/schedule/needs`. Two or more unsaved edits are not bundled and still show the honest offline message.
- Size: first build 7.74 MB (index.json 1.76 MB because every entry stored its request body). Orchestrator chose to trim `request` from the 336 new index entries and accept the rest. Regenerated with the script: 495 files, 6.82 MB raw; largest file is index.json at 837 KB, largest response 22 KB (gzip of the responses about 0.44 MB). No service worker or vite-plugin-pwa/workbox is configured (vite.config.ts has only react + tailwind), so no precache size limit applies; the bundle is per-key files fetched on demand via index.json.
- Backend tests (`test_demo_bundle.py`): exact counts for the variants; a unit test that each variant changes exactly one slot and covers every swap; a test that a sample of 5 variants (all three requests each) in the committed bundle is byte-identical to a fresh Engine call. `test_committed_bundle_is_up_to_date` and the sync test pass. Full backend suite green, engine coverage 98.17%.
- Frontend: `src/test/bundle.ts` rebuilds `request` from the key for key-only entries. `demoSchedule.test.tsx` looks up the saved schedule by its exact key, the offline-message test now uses two unsaved changes, and a new test does a single-slot swap in demo mode (draft impact equals the bundle values, Simpan jadwal saves, Dapur shows the new Engine total, needs list updated, no offline message). Full vitest 93 files / 1095 tests pass; lint passes.
- `e2e/smoke.spec.ts`: removed the `@backend` tag from the Dapur edit test (one swap, all requests now in the bundle). Not run here (no Playwright in this session).

## 2026-12-01 - offline demo bundle: independent verification (orchestrator, cloud copy of the working tree)
- Full `npx vitest run`: 93 files, 1095 tests passed, rc 0. `npm run lint` rc 0. `npm run build` rc 0. `npm run build:demo` rc 0 (dist 8.9 MB, `demo-bundle/` 495 files, none over 2 MB).
- Backend `uv run pytest` rc 0. `ruff check` rc 0. `ruff format --check` first flagged `tests/unit/test_demo_bundle.py` (one call wrapped over three lines); joined to one line, now 82 files clean.
- Playwright against the static demo build (`vite preview --mode demo`, no backend): 27 passed, rc 0, including the Dapur edit flow (other day, Lihat bahan, Ganti menu as draft, Simpan jadwal, Daftar follows).
- Note for the write-up: the app ships a web manifest but no service worker, so "offline" means "no backend needed" (the demo bundle is static files), not "works with no network". Do not claim offline install in the submission unless a service worker is added.

## 2026-12-01 - superapp-v1 final report (group 10, tasks 10.1 and 10.2)

**What superapp-v1 delivered (groups 1-9, committed)**
- Beranda (`/app`): greeting, module grid (eight modules from one registry, fixed order, "Segera" sheet for modules not built), today's menu, demo-day label in demo mode.
- Dapur: weekly calendar with a Saved_Schedule and a Draft_Schedule per active slot, dish picker, portions as a multiple of the family meal, "Salin minggu lalu", draft impact from the Engine (`/schedule/cost` with `compare_to`), "Simpan jadwal" and "Buang perubahan". Backend: `engine/schedule.py`, `/schedule/cost`, `/schedule/needs`, `/budget/remaining`.
- Detail: per-ingredient cost from the Engine for the chosen portions, "Sudah punya" toggles and a stock confirmation.
- Daftar: shopping list grouped by commodity category, checks kept per week and commodity (not purchases), confirmed stock subtraction kept per saved schedule.
- Tunda: wishes with an optional product link (http/https only), status field, hours of work from the Engine, dropped wishes excluded from savings counts.
- Belanja: closed screen. Any `/app` path containing `belanja`, `keranjang`, `cart`, `checkout` or `bayar` renders it. No cart, checkout or payment.
- Barangku and Jual & Berbagi: device-only simulation. Listings move `terbit -> dipesan -> diserahkan` only, and no listing value flows into Uang or savings.
- Demo bundle: static Engine responses (158 responses before the single-slot work, 495 files in the current `demo-bundle/`), including 112 single-slot schedule variants so "Ganti menu" plus "Simpan jadwal" works with no backend. Demo state is stored under separate `cukup.demo.*` keys.

**How Kiro was used**
- Specs: `cukup-engine`, `dapur-app`, `bento-ui`, `polish-v2`, `superapp-v1`, each with requirements, design and tasks. Work was executed task by task, with the spec task stated before each edit.
- Hooks: Engine Guard (runs the backend suite through `scripts/hooks/engine_guard.py`, output in `test_output.txt`) and Secret Sentry (blocks secrets from being written).
- Steering: product, tech, structure, rules, money-engine. They fix integer rupiah, Engine-only money math, the banned-words copy rules and the one-command-per-shell-call rule for PowerShell 5.
- Property tests: Hypothesis for the schedule engine (design Properties 1-7) and fast-check for the frontend (Properties 8-17: week calendar, greeting bands, module registry, product link, dropped wishes, closed Belanja, listing state machine, demo isolation).
- Orchestrator verification loop: the agent shell often returned garbled output or exit -1, so the orchestrator re-ran the full set in a clean cloud copy and the results were written into this log.

**Verification (orchestrator, clean cloud copy, 2026-12-01; see the entry above)**
- `npx vitest run`: 93 files, 1095 tests, rc 0.
- `npm run lint` rc 0. `npm run build` rc 0. `npm run build:demo` rc 0.
- Backend `uv run pytest` rc 0. `ruff check` rc 0. `ruff format --check` clean (82 files, after one formatting fix in `tests/unit/test_demo_bundle.py`).
- Playwright against the static demo build with no backend: 27 passed, rc 0. Not re-run in this session.
- Local cross-check in this session (task 10.1): NOT CONFIRMED. `python scripts/hooks/engine_guard.py` was run twice; the shell returned exit code -1 with garbled echo and `test_output.txt` still read `RUNNING...`. `npm.cmd run lint` redirected to `frontend/lint_out.txt` also returned exit -1 and produced no file. No local pass or fail is claimed; the orchestrator results above are the evidence. Dion can re-run both commands in his own terminal.

**Limitations**
- There is no service worker. The app ships a web manifest, so "offline" means no backend needed for the static demo bundle, not offline install. Do not claim offline install.
- In the static demo, one unsaved schedule change works. Two or more unsaved changes are not in the bundle and need the backend (the UI shows the offline message).
- Barangku items cannot be deleted.
- Not built, and needing backend or API work: a real marketplace backend for Jual & Berbagi, payments, a Stok Rumah engine, Tagihan, a store catalogue, partner APIs, and actual-spend sync.
- Earlier logged gaps still apply: in demo, hours of work for free-form wishes and confirmed stock subtraction show the offline message because they are not in the bundle.

- 2026-12-01, superapp-v1 Req 13 copy: Daftar shows `daftar.roundingNote` under the total (only with a Saved_Schedule) explaining that it can differ by a few rupiah from the Dapur estimate because of per-ingredient rounding; no money logic changed. `Daftar.test.tsx` 13/13 passed, `npm.cmd run lint` passed (tsc, ESLint, i18n 17 tests).

## 2026-12-01 - superapp-v1 follow-up: UX batch before the demo video (docs/handoff/2026-12-01_UX_FIXES.md)
Copy, layout and navigation only. No money logic changed; every rupiah is still Engine output. Frontend paths below are under `frontend/src/`.
1. **Two plans must not look like one.** Dapur number "Estimasi rencana" is now "Estimasi jadwal tersimpan". The monthly favourites plan is "Perkiraan sebulan (menu favorit)" with the explainer line `rencana.monthlyNote`; over-budget line is "Perkiraan sebulan melebihi anggaran masak sebesar"; "jika diterima" and "setelah tukar" follow. The Rencana screen shows the monthly card first and the saved-schedule card below it, titled "Jadwal tersimpan di Dapur". The Uang card shows "Belum ada tukar yang diterima." instead of Rp 0. Files: `i18n/id.json`, `i18n/en.json`, `microapps/dapur/Rencana.tsx`, `microapps/dompet/Dompet.tsx`, `components/MetricCards.tsx`.
2. **Dapur tabs.** Tab "Harga bulan ini" is now "Harga & tukar" (EN "Prices & swaps"); inner heading `home.title` is "Biaya menu bulan ini". Engine chip is "dihitung Cukup" (EN "computed by Cukup"). Deviation from the handoff: the handoff proposed "Harga & hemat", but "hemat" is a banned word (product principle 2, `copy.test.ts` allows it only in two "Potensi hemat" keys), so "Harga & tukar" is used. Files: `i18n/id.json`, `i18n/en.json`.
3. **One compact demo bar.** `DemoBadge` now shows "Contoh fiktif · data demo offline" (or "Contoh fiktif" when online) and a 44 px "Keluar" button in one bar (max 52 px); `OfflineBanner` hides in the demo; personal mode keeps its banner. `data-testid="demo-badge"` kept. Files: `components/DemoBadge.tsx`, `app/Shell.tsx`, i18n.
4. **Beranda grid.** Available modules first, then a "Segera hadir" label and the soon modules, muted and still tappable (new `groupModules` in `app/modules.ts`). Files: `app/modules.ts`, `app/ModuleGrid.tsx`, i18n.
5. **Flow continuity.** After "Simpan jadwal" the success status links to "Lihat daftar kebutuhan" (`/app/daftar`); after "Terima perubahan" Rencana offers "Kembali ke Dapur"; the Daftar header has "Ubah jadwal di Dapur". Files: `microapps/dapur/NeedsAggregation.tsx`, `microapps/dapur/Rencana.tsx`, `microapps/dapur/Daftar.tsx`, i18n. (There is no accept action on the Harga & tukar tab; "Lihat perubahan" there opens Rencana.)
6. **Double arrow.** `DriverRow` in `microapps/dapur/BulanIni.tsx` no longer renders an arrow icon next to `DeltaText`, so each value has one triangle.
7. **Landing (EN).** New hero sub-line; Market Radar, Dompet, Tunda-hours and PWA tiles replaced by Dapur (cost per cook from the bundle ranking), Daftar, Tunda, Barangku & Jual and a muted "Coming soon" tile; BentoCards 4th card is "Cost per cook" instead of the shopping-list total; unused room/hours queries removed from the landing data hook. Files: `landing/Hero.tsx`, `landing/HeroGrid.tsx`, `landing/BentoCards.tsx`, `landing/useLandingData.ts`. Not changed: the static micro-app list in `landing/Sections.tsx` (still names Pasar and Dompet); it is not in the handoff list.

Spec text updated (`.kiro/specs/superapp-v1/`): requirements.md Requirement 2 criterion 2 (grid grouping) and Requirement 6 criteria 3 and 4 (number renamed); design.md the mermaid node "Harga & tukar", the Module_Registry grid bullet, the Dapur tree (ThreeNumbers and the Harga tab) and Property 14.

Tests updated or added: `app/ModuleGrid.test.tsx`, `app/modules.property.test.ts`, new `app/uxFixes.test.tsx`, `microapps/dapur/{BulanIni,Dapur,Rencana.savedSchedule,stockConfirm}.test.tsx`, `microapps/dompet/Dompet.c03.test.tsx`, `components/components.test.tsx`, `landing/{Hero,BentoCards,landing}.test.tsx`; Playwright `frontend/e2e/smoke.spec.ts` (label "Estimasi jadwal tersimpan"), not run.
Results: Vitest on `src/app src/components src/i18n src/landing src/microapps src/state` 73 files, 456 tests passed; `npm.cmd run lint` (tsc, eslint, copy test) passed. Playwright and servers not run (orchestrator runs e2e).

## 2026-12-01 - UX batch: independent verification (orchestrator, cloud copy of the working tree)
- Full `npx vitest run`: 94 files, 1104 tests passed, rc 0. `npm run lint` rc 0. `npm run build` rc 0. `npm run build:demo` rc 0.
- Playwright against the static demo build (no backend): 27 passed, rc 0.
- Walkthrough at 390 px: one demo bar ("Contoh fiktif · data demo offline" + Keluar); Beranda lists available modules first and "Segera hadir" below; Dapur shows "Estimasi jadwal tersimpan"; Rencana, Harga & tukar and Uang label the monthly favourites plan "Perkiraan sebulan (menu favorit)" with the explainer; after Terima the status offers Batalkan and Kembali ke Dapur; the landing shows the super app modules with bundle numbers only.
- Demo footage re-recorded from this build.

## 2026-12-02 - static demo: no more "Perlu koneksi" on common actions (handoff docs/handoff/2026-12-02_DEMO_OFFLINE_GAPS.md)
- Found by the orchestrator clicking through the static demo: three actions showed the offline message. (1) "Pilih menu" on an empty Dapur slot, (2) adding a Tunda wish (hours of work), (3) "Catat belanja".
- Kiro: `scripts/make_demo_bundle.py` now also precomputes filling every empty slot of the demo week with each dish (Engine output, same key format). Bundle regenerated by the script: 663 files, largest `index.json` 1.19 MB (under the 2 MB precache limit). `test_demo_bundle.py` counts and the sample-vs-Engine test updated. Demo mode only: Tunda and Catat belanja show a calm note that the Engine computes hours / remaining budget when the app is connected; the item or record is still saved; no rupiah or hours are computed in the UI. Personal-mode offline messages unchanged.
- Kiro's session was cut off by a laptop disconnect before it wrote this entry; the orchestrator wrote it from the files and verified in a clean cloud copy:
  - Vitest 94 files, 1278 tests, rc 0. Lint rc 0. Build rc 0. build:demo rc 0 (no bundle file over 2 MB).
  - Backend pytest 460 passed. Ruff check first flagged one comment line of 101 chars in `test_demo_bundle.py`; shortened, now rc 0; format clean.
  - Playwright on the static demo build: 27 passed, rc 0.
  - Click-through: filling an empty slot on Sen 2, Sel 3 and Min 8 Nov shows the draft impact, saves (estimate Rp261.053 -> Rp288.777) and Daftar follows, no offline message; Tunda add and Catat belanja show no offline message. Known remaining case: two or more unsaved changes at once.

## 2026-12-02 - Batch A: Dapur becomes a recipe book (spec buku-resep, handoff docs/handoff/2026-12-02_BATCH_A_BUKU_RESEP.md)
- Spec written first: `.kiro/specs/buku-resep/` (requirements R1-R8 in EARS, design, tasks 1-8).
- Task 1, data: `steps_id` / `steps_en` (4-6 steps, no times, no numbers, no health claims) added to all 8 recipes by the idempotent one-off `scripts/add_recipe_steps.py` (keeps CRLF and alignment). Telur Balado uses the 4 steps of `ResepCaraMasak.dc.html` exactly. `db/seed.py` loads them as display text (`Catalog.recipe_steps`); the Engine does not read them. `GET /recipes` adds `steps_id`, `steps_en` and `ingredient_ids` (recipe line order). New test `test_recipes_carry_steps_and_ingredient_order`.
- Task 2, demo bundle: `make_demo_bundle.py` stores the Engine's real HTTP 409 `missing_price` answer (status 409) when allowed; delta and swaps for every recipe; one-slot detail costs (portions 1..20) for every recipe; one `/dishes/ranking` over all recipes for the grid. Regenerated with the script: 729 entries, 6 of them 409 (delta and swaps of tumis_kangkung, tempe_orek, semur_daging; no price for kecap_manis). `lib/api.ts` maps a stored 409 to `MissingPriceApiError`, so the demo shows "Estimasi belum lengkap" instead of "Perlu koneksi". New test `test_every_recipe_has_a_bundled_detail_answer`.
- Task 3, Dapur tabs: Resep (default) | Jadwal | Harga & tukar, deep-linkable `?tab=`; `?day=` opens Jadwal on a day; `/app/minggu` redirects to `/app/dapur?tab=jadwal`. Beranda "Buka Dapur" opens Resep; schedule links (Atur/Ubah jadwal, Kembali ke Dapur, saved-schedule card, Bulan ini week tile) open `?tab=jadwal`. Resep grid (`DapurResep.tsx`, pure `recipeBook.ts`): Engine cost per cook at 1x and Engine change vs last month from the grid ranking, first 3 ingredients in line order, "Foto menyusul" placeholder, missing-price chip plus one summary card that opens the existing HargaSheet.
- Task 4, detail: hero with back link, tag and step-count chips, Engine cost card with the portions stepper and the change chip (only at 1x, the Engine delta basis), Bahan | Cara masak (`?view=cara`), rows with the "Ada" mark (existing owned-mark store; copy "Sudah punya" -> "Ada"), swap hint, price breakdown and explanation in a collapsible section, sticky "Tambah ke jadwal" / "Masak". `DishIngredients` split into `useDishLines`, `DishCostCard`, `DishLines`.
- Task 5, Mode masak `/app/hidangan/:id/masak`: one step per screen, `?step=`, progress segments (progressbar), arrow keys, focus on the step heading, Selesai back to the detail. No timer, no photos.
- Task 6, Tambah ke jadwal sheet: visible week (demo week in demo), meal choice with "Masih kosong · diisi X" / "<dish> · akan diganti", writes the Draft_Schedule through `setSlot` (replace keeps portions, empty gets 1), then opens Jadwal on that day with the draft bar. Saved schedule unchanged until Simpan jadwal.
- Task 7: `e2e/smoke.spec.ts` updated (Buka Dapur lands on Resep, then Jadwal tab); new `e2e/buku-resep.spec.ts` (Beranda -> Resep -> Telur Balado -> Cara masak -> Mode masak next/prev -> Tambah ke jadwal Selasa Pagi -> draft -> Simpan jadwal -> Daftar changes). Not run (orchestrator runs e2e).
- Tests added: `DapurResep.test.tsx`, `ResepDetail.test.tsx`, `ModeMasak.test.tsx`, `TambahJadwal.test.tsx`, api offline-409 and grid-key tests. Updated: tests that assumed Dapur opens on Jadwal or rendered `/app/minggu` (Dapur, Dapur.editor, stockConfirm, demoSchedule, shell, audit, screens, Minggu.needs), schedule-link hrefs, `schemas.test.ts` (409 entries validate as `missing_price`), and ranking lookups now use the exact favourites key (`favoritesRankingKey`) because the bundle holds two rankings. `liveFetch` in tests now answers a stored 409 with status 409.
- Evidence:
  - Backend `python scripts/hooks/engine_guard.py` (full suite, after all backend changes): `test_output.txt` all dots, no F or E, engine coverage 98.17% (gate 95%).
  - Frontend, run by a sub-agent because this session's shell stopped executing commands (logs in the repo root): `npx.cmd tsc --noEmit` exit 0; `npx.cmd eslint .` exit 0; `npm.cmd run lint` exit 0 (i18n 17/17); `npx.cmd vitest run` 98 files, 1374 tests passed, exit 0. The first run found 1 tsc error, 4 ESLint errors (unused import, tablist key handler, `Math.max`, radio label depth) and 2 failing ResepDetail tests; all fixed before the passing run. A `layoutNavigation.test.tsx` load error in that first run came from a lowercase `d:` working directory and did not recur.
  - Not run: Playwright, `build`, `build:demo`, ruff. The demo bundle size after regeneration was not measured.
- Files to delete by hand: `scripts/tmp_buku_resep_test_edits.py` (one-off test edit script), repo-root logs `tsc_out.txt`, `vitest_out.txt`, `eslint_out.txt`, `lint_out.txt`.

## 2026-12-02 - Batch A (Buku Resep) independent verification (orchestrator, cloud copy of the working tree)
- Spec `.kiro/specs/buku-resep`: 20/20 tasks done (Kiro, about 81 credits).
- Full `npx vitest run`: 98 files, 1374 tests passed, rc 0. `npm run lint` rc 0. `npm run build` rc 0. `npm run build:demo` rc 0 (no file over 2 MB).
- Backend `uv run pytest`: 462 passed. `ruff check` rc 0, `ruff format --check` clean.
- Playwright on the static demo build (no backend): 28 passed, rc 0, including the new `buku-resep.spec.ts` (Beranda -> Resep -> Telur Balado -> Cara masak -> Mode masak -> Tambah ke jadwal -> draft -> Simpan -> Daftar).
- Screens at 390 px: Resep grid with the 8 generated photos and Engine costs; Semur Daging, Tempe Orek and Tumis Kangkung show "Estimasi belum lengkap" (kecap manis has no price) instead of the offline message; detail with Bahan / Cara masak tabs and sticky "Tambah ke jadwal" / "Masak"; Mode masak step 1 of 4; add-to-schedule sheet shows empty vs replaced slots and the draft note.

## 2026-12-03 - Batch B: the other pages in the Buku Resep look (spec buku-resep R9-R17, handoff docs/handoff/2026-12-02_BATCH_B_RESTYLE.md)

- Spec first: Batch B requirements R9-R17 (EARS), design notes and tasks 9-17 appended to `.kiro/specs/buku-resep/`.
- Shared pieces: `components/ui.tsx` (`Card` with tones and a dashed variant, `Tabs`, `StatCard`, `SectionTitle`); `layout.tsx` re-exports `Card`. `lib/proportion.ts` (`impactWidths`, `segmentWidths`, `barWhole`) gives layout ratios from Engine integers; nothing is displayed from them. `lib/coolingOff.ts` gained `waitProgress`.
- Beranda: one hero element that shows today's first meal (photo, name, Engine cost per cook, "Buka Dapur") and falls back to the generic hero; `app/todayMeals.ts` feeds the hero and "Menu hari ini" so both show the same meal. Colored module tiles, dashed "Segera hadir" tiles, rows with photo thumbnails, sell card.
- Dapur Jadwal: numbers in one card, week range navigator, day chips with dots, slot cards with photo, Engine cost, compact portions stepper, "Lihat resep", "Ganti menu". Empty slot is a dashed card "Pilih dari Buku Resep" that opens Resep in pick mode (`?tab=resep&pick=<date>:<meal>`); the chosen recipe goes into the draft only.
- Harga & tukar: impact card with per-ingredient bars, swap card with photo and Terima / Tetap (same Engine facts and swap store as Rencana), dark "Perkiraan sebulan (menu favorit)" card with budget bar, per-dish rows with thumbnails. The two money cards moved to Uang (C01 test retargeted to `/app/dompet`, same assertions).
- Daftar: green total card with line and tick counts, group dots, checkbox rows. Uang: household card with a proportion bar and legend, envelope card (peach and a link to the swaps when short), status cards. Tunda: counters, status cards with progress, the three choices on ready cards, dark add form. Barangku: item cards with Tawarkan and a dashed add card. Jual: progress segments, preview card, Terbit → Dipesan → Diserahkan strip.
- New copy keys in both dictionaries; "Lihat bahan" on slot cards became "Lihat resep". Tests added: `ui.test.tsx`, `proportion.test.ts` (with a property test), `Dompet.restyle.test.tsx`, new cases in TodayMenu, Dapur.editor, BulanIni, Daftar, Tunda and Barangku tests. Updated without loosening: ModuleGrid soon-tile text, demoSchedule and Dapur.editor flows for the pick mode, e2e `smoke.spec.ts` ("Lihat resep") and `superapp.spec.ts` (Tunda counter). Playwright not run.
- Verification: editor diagnostics clean on every changed file; `ui.test.tsx` + `proportion.test.ts` passed (2 files, 13 tests). The full vitest run and `npm.cmd run lint` did not complete: the agent shell on this machine stopped running commands reliably (background runs were cut off). A partial full run showed 3 failing tests before it stopped; one cause was found and fixed (the hero swapped its "Buka Dapur" link node while loading, which broke `DapurResep.test` "Buka Dapur opens Resep"). Full vitest and lint still need a run.
- Temp files left for manual deletion: `.tmp_run_frontend.py`, `vitest_b0.txt`, `vitest_b3.txt`, `vitest_full.txt`.

## 2026-12-03 - Batch B independent verification (orchestrator, cloud copy of the working tree)
- Kiro's agent shell stopped running commands, so Kiro could not finish the full vitest run or lint and left tasks 9-17 open. The orchestrator ran them in a clean cloud copy.
- First full `npx vitest run`: 101 files, 1401 passed, 1 failed. `Dapur.test.tsx` "marks the selected chip..." still expected the old day-chip class `min-h-14` (56 px); the Batch B chips are `min-h-[60px]` (60 px, still above 44 px). The assertion now checks `min-h-[60px]`; nothing loosened.
- Re-run: 101 files, 1402 tests passed, rc 0. `npm run lint` rc 0. `npm run build` rc 0. `npm run build:demo` rc 0.
- Backend `uv run pytest` 462 passed; `ruff check` rc 0.
- Playwright on the static demo build: 28 passed, rc 0.
- Screens at 390 px: Beranda hero with today's meal photo, Dapur Jadwal with photo slot cards and the dashed "Pilih dari Buku Resep" slot, Harga & tukar with impact bars and the swap card, Daftar green total card, Uang proportion bar and shortfall card, Tunda counters and dark form, Barangku cards, Jual stepper. Tasks 9-17 marked done on this evidence.

## 2026-12-03 — money-first 1.1 (data + engine display_name)

- Spec: `.kiro/specs/money-first`, task 1.1 (R1.1-R1.5).
- Added `main_commodity_id`, `name_pattern_id/en` to 5 recipes; `dish_label_id/en` to daging_ayam_ras, daging_sapi_1/2, telur_ayam_ras, tempe. Loaded in `db/seed.py`; new defaulted fields on `Commodity` and `Recipe`; `swaps.py` keeps them on the modified recipe.
- New pure `engine/naming.py::display_name(recipe, swaps, lang, commodities)`; tests in `tests/unit/test_naming.py` and `tests/property/test_naming_property.py`.
- NOT VERIFIED: the shell stopped responding on `python scripts/hooks/engine_guard.py tests/unit/test_naming.py` (garbled echo, exit code -1). `test_output.txt` is stale (older full run). Stopped per the brief; the orchestrator should run the tests.

## 2026-12-03 - Batch C: Money first (money-first tasks 1-5)
- Spec: `.kiro/specs/money-first`, tasks 1-5 (R1-R3); log entry is task 6 (R4.3).
- Context-aware dish display names: seed data gained `main_commodity_id`, `name_pattern_id/en` (recipes) and `dish_label_id/en` (commodities). The pure engine function `display_name` (`engine/naming.py`) builds names such as "Tempe Goreng Bumbu Kuning" after a swap, with unit and property tests. The API returns `display_name_id` and `display_name_en` wherever a dish appears after swaps (plan, rencana, swaps, schedule, dish cost/delta), and `scripts/make_demo_bundle.py` was updated.
- Frontend: one `dishName(item, lang)` helper; display names on the swap card ("Ayam Goreng Bumbu Kuning -> Tempe Goreng Bumbu Kuning"), Jadwal, Daftar, Beranda and the detail header (with a "dari <original>" note).
- Beranda reorganised money first: greeting line, money hero "Sisa uang bulan ini" with a proportion bar, "Cek kesehatan uang" rows (fact + existing action, missing-data state, Tagihan marked "Segera"), compact "Hemat dari dapur" card, the app grid, and a Jual teaser. Vitest and e2e specs updated.
- Landing hero and manifest copy rewritten; landing test updated.
- Verification: pending orchestrator. Task 1 evidence from the cloud copy: pytest 473 passed, ruff clean. Tests, lint, build and demo bundle regeneration for tasks 2-5 are pending orchestrator (no suites were run in the agent shell).

## 2026-12-03 - Batch C independent verification (orchestrator, cloud copy)
- Kiro ran spec `money-first` as six tasks started from the task list (agent shell skipped, as instructed). Elapsed about 35 minutes.
- Demo bundle regenerated with `scripts/make_demo_bundle.py` (729 responses); swap answers now carry display names, e.g. "Tempe Goreng Bumbu Kuning", "Sambal Goreng Tempe".
- Fixes made during verification:
  - `CekKesehatan.tsx`: a wish whose 7 days are over ("evaluate") still counts as waiting in the Tunda row (the vitest fixture caught it).
  - `engine/planner.py`: swap descriptions used raw commodity ids ("Ganti daging_ayam_ras dengan tempe"); they now use names ("Ganti daging ayam ras dengan tempe"). Pre-existing, visible on the new Beranda swap card.
  - Check-up rows stack the action under the fact so "Kurang Rp91.358" no longer wraps at 390 px; action pills get a thin ring.
- Results: backend `pytest` 479 passed, `ruff` clean; frontend `vitest run` 102 files / 1,413 tests passed; `npm run lint` 0; `build` 0; `build:demo` 0; Playwright 28/28 on `vite preview --mode demo`.
- Screens at 390 px: Beranda opens on "Sisa uang bulan ini" Rp12.908.642 with the split bar, then "Cek kesehatan uang" (Kurang Rp91.358 → tukar pintar potensi Rp148.956; Estimasi jadwal Rp261.053; Tunda; Tagihan Segera), then "Hemat dari dapur". Landing: "Make your family's money enough."

## 2026-12-03 - Live demo deployed
- https://cukup.bydion.id (static demo build, fictional data, no backend). DNS A record `cukup` -> Hetzner 91.99.144.211 (Hostinger DNS). nginx site `/etc/nginx/conf.d/cukup.conf` with SPA fallback, files in `/var/www/cukup`, Let's Encrypt certificate (expires 2027-03-03, certbot renewal timer set up by certbot).
- Checks: HTTPS 200, `/app/dapur` 200 (SPA route). In Chrome: demo family opens on "Sisa uang bulan ini" Rp12.908.642 and "Kurang Rp91.358"; Rencana shows "Ayam Goreng Bumbu Kuning → Tempe Goreng Bumbu Kuning".
- The Playwright suite could not run against the live URL from the orchestrator sandbox (egress blocked); it passes 28/28 on the identical build served locally.

## 2026-12-03 - Demo video
- https://youtu.be/QRECLBgEi28 (Unlisted, channel @diondt), 2:05. App footage recorded with Playwright from the static demo build; Kiro scenes are rendered from the real /.kiro files; narration AI-generated (Kokoro TTS), stated in the description.

## 2026-12-03 - LinkedIn post (Best Startup bonus)
- https://www.linkedin.com/feed/update/urn:li:share:7534274348694790144/ (posted on Dion's profile with his go-ahead; links the live demo and the video).

## 2026-12-03 - Devpost submission
- Submitted: https://devpost.com/software/cukup-make-your-family-s-money-enough (Frankenstein, Best Startup bonus). Video made Public (Devpost rejects unlisted). PR #5 merged into main. README rewritten with live demo, video, run and test instructions. Pending: repo visibility to public (GitHub sudo confirmation by Dion), README PR, About section.
