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
