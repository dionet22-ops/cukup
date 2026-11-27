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
