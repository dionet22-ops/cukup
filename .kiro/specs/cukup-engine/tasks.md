# Implementation Plan: Cukup Engine

- [ ] 0. Verify data sources (no code)
  - Check data.go.id monthly provincial consumer price datasets: license, format, latest month, commodity list.
  - Check BI PIHPS export/terms. Record findings in `docs/KIRO_USAGE.md` and update design open questions.
  - _Requirements: 3.1_

- [ ] 1. Scaffold backend
  - `backend/` with uv, FastAPI, SQLModel, pytest, hypothesis, ruff; `app/main.py` health endpoint; CI-free local test run passes.
  - _Requirements: 10.1_

- [ ] 2. Money core
  - [ ] 2.1 `engine/money.py`: `Rupiah`, `div_round_half_up`, `EngineValidationError`.
  - [ ] 2.2 Unit tests + property P1.
  - _Requirements: 1.1, 1.2, 1.4_

- [ ] 3. Units and domain types
  - [ ] 3.1 `engine/units.py` reference sizes; frozen dataclasses for Commodity, Recipe, RecipeLine, Household, SwapRule.
  - [ ] 3.2 Validation: unit mismatch error names the offending line.
  - _Requirements: 2.1, 2.2, 2.3_

- [ ] 4. Seed data (fictional household, public prices)
  - [ ] 4.1 `data/seed/commodities.json` (~25 commodities) and `recipes.json` (start with 8 dishes incl. sayur asam, sayur lodeh, brongkos, telur balado, tempe orek, ayam goreng, tumis kangkung, sop ayam).
  - [ ] 4.2 `reference_prices.json` for ingredients without official data, each with a note.
  - [ ] 4.3 `swap_rules.json` (~10 curated rules).
  - _Requirements: 3.2, 6.1_

- [ ] 5. Price import and resolution
  - [ ] 5.1 `scripts/import_prices.py` → `data/prices/<province>/<YYYY-MM>.json` with snapshot id.
  - [ ] 5.2 `engine/prices.py` priority resolver with source tags; `MissingPriceError`.
  - [ ] 5.3 Property P11.
  - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [ ] 6. Recipe costing
  - [ ] 6.1 `engine/costing.py` line and recipe cost with household portion factor.
  - [ ] 6.2 Hand-checked fixture test; properties P2, P3.
  - _Requirements: 2.4, 4.1, 4.2, 4.3, 4.4_

- [ ] 7. Delta and drivers
  - [ ] 7.1 `engine/delta.py` compare two periods, basis points, ranked drivers.
  - [ ] 7.2 Property P4; zero-previous-cost test.
  - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [ ] 8. Swaps
  - [ ] 8.1 `engine/swaps.py` evaluate rules, filter positive savings.
  - [ ] 8.2 Property P5.
  - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [ ] 9. Planner
  - [ ] 9.1 Baseline rotation with weekly cap and staples.
  - [ ] 9.2 Candidate actions, fixed ordering, sequential application, infeasible result with shortfall.
  - [ ] 9.3 Properties P6, P7, P8.
  - _Requirements: 7.1–7.7_

- [ ] 10. Determinism
  - [ ] 10.1 Canonical JSON serializer (sorted keys, stable ordering).
  - [ ] 10.2 Property P9.
  - _Requirements: 9.1, 9.2_

- [ ] 11. Explainer
  - [ ] 11.1 `explain/guard.py` number extraction + normalization.
  - [ ] 11.2 `TemplateExplainer` (ID + EN).
  - [ ] 11.3 `LLMExplainer` interface behind `EXPLAINER_PROVIDER` (implementation deferred until provider is chosen).
  - [ ] 11.4 Property P10.
  - _Requirements: 8.1–8.4_

- [ ] 12. API
  - [ ] 12.1 Routers for prices, dish cost, delta, swaps, plan, explain.
  - [ ] 12.2 Error mapping (422/409) and API tests.
  - _Requirements: 10.1, 10.2, 10.3_

- [ ] 13. Demo fixture
  - [ ] 13.1 `data/seed/demo_household.json` (Sari persona, fictional) and two price periods so the demo shows "sayur asam up, lodeh stable".
  - [ ] 13.2 End-to-end test of the demo story through the API.
  - _Requirements: 4, 5, 6, 7_
