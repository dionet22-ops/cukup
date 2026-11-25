# Implementation Plan: Cukup Engine

- [x] 0. Verify data sources (no code) — see docs/DATA_SOURCES.md
  - Check data.go.id monthly provincial consumer price datasets: license, format, latest month, commodity list.
  - Check BI PIHPS export/terms. Record findings in `docs/KIRO_USAGE.md` and update design open questions.
  - _Requirements: 3.1_

- [x] 1. Scaffold backend
  - `backend/` with uv, FastAPI, SQLModel, pytest, hypothesis, ruff; `app/main.py` health endpoint; CI-free local test run passes.
  - _Requirements: 10.1_

- [x] 2. Money core
  - [x] 2.1 `engine/money.py`: `Rupiah`, `div_round_half_up`, `EngineValidationError`.
  - [x] 2.2 Unit tests + property P1.
  - _Requirements: 1.1, 1.2, 1.4_

- [x] 3. Units and domain types
  - [x] 3.1 `engine/units.py` reference sizes; frozen dataclasses for Commodity, Recipe, RecipeLine, Household, SwapRule.
  - [x] 3.2 Validation: unit mismatch error names the offending line.
  - _Requirements: 2.1, 2.2, 2.3_

- [ ] 4. Seed data (fictional household, public prices)
  - [x] 4.1 `data/seed/commodities.json` (~25 commodities) and `recipes.json` (start with 8 dishes incl. sayur asam, sayur lodeh, brongkos, telur balado, tempe orek, ayam goreng, tumis kangkung, sop ayam).
  - [ ] 4.2 `data/seed/reference_prices.json` for ingredients without official data; each entry has `commodity_id`, `price_per_ref_unit` (int rupiah), `basis_note`, `as_of` (YYYY-MM).
  - [x] 4.3 `data/seed/swap_rules.json` (~10 curated rules).
  - [x] 4.4 `data/seed/demo_household.json` (Sari persona, fictional) with `province`, `adults`, `children`, `child_factor_permille`, `food_budget`, `favorite_recipe_ids`, `demo_snapshot_prev`, `demo_snapshot_now`.
  - _Requirements: 3.2, 3.5, 6.1, 13.1_

- [x] 5. Price import and resolution
  - [x] 5.1 `scripts/import_prices.py` → `data/prices/<province>/<YYYY-MM>.json` with `price_snapshot_id = '<province>:<YYYY-MM>:<first 8 hex of sha256 of canonical JSON>'`.
  - [x] 5.2 `engine/prices.py` priority resolver with source tags; `MissingPriceError`; staleness flag for reference estimates older than 3 months.
  - [x] 5.3 Property P11.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

- [x] 6. Recipe costing
  - [x] 6.1 `engine/costing.py` line and recipe cost with household portion factor.
  - [x] 6.2 Hand-checked fixture test using worked example from design.md; properties P2, P3.
  - _Requirements: 2.4, 4.1, 4.2, 4.3, 4.4_

- [x] 7. Delta and drivers
  - [x] 7.1 `engine/delta.py` compare two periods, basis points, ranked drivers.
  - [x] 7.2 Property P4; zero-previous-cost test.
  - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 8. Swaps
  - [x] 8.1 `engine/swaps.py` evaluate rules, filter positive savings.
  - [x] 8.2 Property P5.
  - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 9. Planner
  - [x] 9.1 Baseline rotation with weekly cap and staples.
  - [x] 9.2 Candidate actions with disruption values (swap=1, replace=2), total ordering by `(-savings_per_disruption, disruption, action_id)`, zero-savings candidates excluded, sequential application, infeasible result with shortfall.
  - [x] 9.3 Properties P6, P7, P8.
  - _Requirements: 7.1–7.9_

- [x] 10. Shopping list
  - [x] 10.1 `engine/shopping.py`: aggregate qty per commodity across week slots and staples, cost per line, total reconciles.
  - [x] 10.2 Unit test with hand-checked totals; property P12.
  - _Requirements: 11.1–11.5_

- [x] 11. Market movers
  - [x] 11.1 `engine/market.py`: compare two snapshots for household's favorite commodities, compute rupiah impact on plan, sort by abs(impact) then commodity_id.
  - [x] 11.2 Unit test; property P13; test for missing-commodity path.
  - _Requirements: 12.1–12.5_

- [x] 12. Budget impact
  - [x] 12.1 `engine/budget.py`: `budget_impact(plan_total, food_envelope) -> BudgetImpact`; stub functions for Dompet/Tunda (deferred to their own specs).
  - [x] 12.2 Unit tests; property P14.
  - _Requirements: 10.3_ (no money in routers)

- [x] 13. Determinism
  - [x] 13.1 Canonical JSON serializer (sorted keys, stable ordering).
  - [x] 13.2 Property P9.
  - _Requirements: 9.1, 9.2_

- [x] 14. Explainer
  - [x] 14.1 `explain/guard.py` number extraction + normalization per the pattern list in design.md (Rp formats, rb/ribu, juta, K, percent→bps, ranges, word-form rejection).
  - [x] 14.2 `TemplateExplainer` (ID + EN).
  - [x] 14.3 `LLMExplainer` interface behind `EXPLAINER_PROVIDER` (implementation deferred until provider is chosen).
  - [x] 14.4 Property P10.
  - _Requirements: 8.1–8.5_

- [x] 15. API
  - [x] 15.1 Routers for prices, dish cost, delta, swaps, plan, shopping list, market movers, budget impact, explain.
  - [x] 15.2 Error mapping (422/409) and API tests.
  - _Requirements: 10.1, 10.2, 10.3_

- [x] 16. Demo fixture and end-to-end test
  - [x] 16.1 Confirm `data/seed/demo_household.json` and two pinned price snapshot files produce stable output.
  - [x] 16.2 End-to-end test of the demo story through the API (onboarding → cost change → drivers → swaps → plan → shopping list → budget impact).
  - _Requirements: 13.1–13.4_
