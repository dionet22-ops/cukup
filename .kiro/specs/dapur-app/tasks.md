# Implementation Plan: Dapur App

Conventions for every task
- State the task id before editing. One task per commit when practical. Work on a feature branch, never `main`.
- Backend tests: `python scripts/hooks/engine_guard.py tests/unit/test_x.py` while developing, full suite (`python scripts/hooks/engine_guard.py`) once at the end of each numbered task. Read `test_output.txt`.
- Use `npm.cmd` and `npx.cmd` (not `npm`/`npx`) everywhere on this machine: PowerShell blocks `npm.ps1`. Frontend commands that exit are fine for the agent (`npm.cmd run lint`, `npm run test`, `npm run build`). Servers (`npm run dev`, preview, backend) are started by Dion; print the command instead.
- No money math outside `backend/app/engine/`. No secrets. Original assets only.
- Append a dated entry to `docs/HACKATHON_LOG.md` at the end of each numbered task.

---

- [x] 1. Preflight: Node toolchain (gate for all frontend tasks)
  - [x] 1.1 Run `node --version` and `npm --version`.
  - [x] 1.2 IF Node is missing or older than 20.19: STOP. Do not create `frontend/`. Print instructions for Dion (install Node 22 LTS from nodejs.org or `winget install OpenJS.NodeJS.LTS`, reopen the terminal, re-run this task) and end the session with that message. Backend tasks 3 to 9 do not need Node and may continue only if Dion says so.
  - [x] 1.3 Record the versions in `docs/HACKATHON_LOG.md`.
  - _Requirements: 1.1, 1.2, 1.4_

- [x] 2. Decisions needed from Dion (blocking where marked)
  - [x] 2.1 Confirm the demo lauk & sayur envelope (Open question 1; proposal Rp1.300.000). **Blocks 8.1.**
  - [x] 2.2 Confirm the demo planner settings: 30 days, 2 slots per day, max 3 per week, rice 150 g per portion per day (Open question 2). **Blocks 8.1.**
  - [x] 2.3 Verify the 173 working-hours divisor and its source, or choose another default; record it in `docs/DATA_SOURCES.md` (Open question 3). **Blocks 8.1.**
  - [x] 2.4 Decide whether to supply a verified `kecap_manis` price so the demo can use 8 dishes (Open question 5). Not blocking.
  - [x] 2.5 Decide whether to implement the planner protein share before the demo (Open question 7). Not blocking.
  - _Requirements: 3.4, 10.2, 14.7_

## Backend additions

_Task 1 result: node v22.23.1, npm 10.9.8 (via `npm.cmd`). Toolchain OK._

- [x] 3. Planner output: baseline total and change details
  - [x] 3.1 Add `baseline_total` to `MonthPlan` and optional detail fields (`recipe_id`, `from_commodity`, `to_commodity`, `rule_id`, `slot_index`, `replacement_recipe_id`) to `AppliedChange`, filled for swap and replace actions.
  - [x] 3.2 Update existing planner tests, determinism test and API/e2e tests that construct or read these objects.
  - [x] 3.3 Unit test: hand-checked baseline and tight-budget case (baseline Rp1.391.358, one swap saving Rp148.956 → total Rp1.242.402).
  - [x] 3.4 Property P15: `total == baseline_total − Σ savings`; feasible baseline ⇒ no changes and equal totals.
  - [x] 3.5 Append a change-log entry to `.kiro/specs/cukup-engine/design.md` (amends Req 7.8).
  - _Requirements: 14.1, 14.9_

- [x] 4. Dompet engine (`engine/dompet.py`)
  - [x] 4.1 `Envelope`, `BreathingRoom`, `breathing_room(income, fixed_installments, envelopes, basis)` with validation (non-negative ints, unique envelope ids), envelopes sorted by id.
  - [x] 4.2 `food_envelopes(food_budget, lauk_sayur_envelope, lauk_sayur_spend)`; error when the envelope exceeds the food budget.
  - [x] 4.3 `breathing_room_from_ranges(...)`: conservative bounds and `basis`.
  - [x] 4.4 Unit tests with hand-checked numbers (income 20.000.000, installments 4.000.000, food split) including the negative-remaining case.
  - [x] 4.5 Property P19: `remaining == income − installments − Σ envelopes`; `over_by == max(0, −remaining)`; adding spend never increases `remaining`; range result ≤ exact result at the low/high bounds.
  - _Requirements: 8.1–8.4, 14.2, 14.9_

- [x] 5. Tunda Dulu engine (`engine/tunda.py`)
  - [x] 5.1 `HoursOfWork` and `hours_of_work(price, monthly_income, work_hours_per_month)` using `div_round_half_up` on minutes, then hours.
  - [x] 5.2 Validation: income > 0, 1 ≤ hours ≤ 744, price ≥ 0, ints only.
  - [x] 5.3 Unit tests with hand-checked values (for example price = income ⇒ `work_hours × 60` minutes; zero price ⇒ 0).
  - [x] 5.4 Property P16: monotone in price and income; scale and zero cases.
  - _Requirements: 10.2, 14.3, 14.9_

- [x] 6. Ranking and swap monthly impact (engine functions)
  - [x] 6.1 `rank_deltas(deltas)` in `engine/delta.py` (delta_bps descending, undefined last, ties by recipe id); unit test.
  - [x] 6.2 Property P17: result is a permutation of the input and ordered.
  - [x] 6.3 `monthly_impact(savings_per_meal, occurrences)` in `engine/swaps.py`; unit test and property P18.
  - _Requirements: 4.1, 6.2, 14.4, 14.5, 14.9_

- [x] 7. API endpoints
  - [x] 7.1 `POST /api/v1/dompet/breathing-room` (request schema, response with `currency`).
  - [x] 7.2 `POST /api/v1/tunda/hours-of-work` (batch items, request order preserved).
  - [x] 7.3 `POST /api/v1/dishes/ranking` (unpriced dishes reported in `unpriced`, no 409).
  - [x] 7.4 `POST /api/v1/swaps/monthly-impact` (recompute plan, count occurrences, evaluate rule; 422 for an unknown rule or a rule without savings).
  - [x] 7.5 `GET /api/v1/commodities`.
  - [x] 7.6 API tests for each endpoint: shape, hand-checked numbers, determinism, 422 cases, reuse of the canonical JSON response helper.
  - _Requirements: 14.2–14.6, 14.10_

- [x] 8. Demo fixture and cleanup
  - [x] 8.1 Extend `data/seed/demo_household.json` with `food_budget`, `lauk_sayur_envelope`, income and installment ranges, `work_hours_per_month`, `plan` settings (values from task 2). Depends on 2.1–2.3.
  - [x] 8.2 Update the loader, fixture test and end-to-end demo test so the planner uses the lauk & sayur envelope and the demo plan has changes; keep byte-determinism.
  - [x] 8.3 Remove the `NotImplementedError` stubs from `engine/budget.py` and the tests that assert them.
  - [x] 8.4 Extend the backend end-to-end test with Dompet before/after and Tunda hours.
  - [x] 8.5 Full backend suite passes; log in `docs/HACKATHON_LOG.md`.
  - _Requirements: 14.7, 14.8, 14.10_

## Frontend foundation

- [x] 9. Scaffold `frontend/` (only after task 1 passed)
  - [x] 9.1 Write `package.json`, `tsconfig` files, `vite.config.ts` (React, Tailwind v4, proxy `/api` to `127.0.0.1:8000`), `index.html`, `eslint.config.js`, `vitest.config.ts`. Prefer writing files over generators.
  - [x] 9.2 `src/main.tsx`, `App.tsx` with a placeholder screen; `npm install` completes.
  - [x] 9.3 Scripts: `dev`, `build`, `build:demo` (sets `VITE_OFFLINE_DEMO=1`), `preview`, `lint`, `lint:copy`, `test`, `e2e`.
  - [x] 9.4 `jalankan-frontend.cmd` at the root: installs on first run, `dev` by default, `demo` argument builds the demo bundle build and serves it on port 4173. Mirrors `jalankan-backend.cmd`.
  - [x] 9.5 `npm run lint`, `npm run test` (one trivial test) and `npm run build` pass. Print the dev command for Dion; do not start it.
  - _Requirements: 1.3, 1.4, 12.1_

- [x] 10. Money core (`lib/money.ts`, `lib/format.ts`)
  - [x] 10.1 Opaque `Rupiah`, `Bps`, `Minutes` and `fromApi` constructors that reject non-integers.
  - [x] 10.2 `formatRupiah`, `formatBps` (id and en), `formatHours` with integer-only logic.
  - [x] 10.3 Unit tests: `0`, `999`, `1000`, `1391358`; bps `608`, `-33`, `193`, `3750`, `1`; both languages; mirrors `backend/app/explain/numfmt.py` results.
  - [x] 10.4 Compile-time test with `@ts-expect-error` proving arithmetic on money types fails (`+`, `*`, `Math.max`).
  - [x] 10.5 ESLint rule forbidding `Math.*`, `parseFloat`, `toFixed` in `src/microapps` and `src/components`.
  - _Requirements: 2.1, 2.2, 2.6_

- [x] 11. API client and schemas (`lib/schemas.ts`, `lib/api.ts`)
  - [x] 11.1 zod schemas (money fields use the opaque transforms) for: prices, dish ranking, delta, swaps, monthly impact, plan, shopping list, movers, breathing room, hours of work, explain, recipes, commodities, demo household, error bodies.
  - [x] 11.2 Typed functions per endpoint, `ApiError` classes for 409 `MissingPrice`, 422 `Validation`, `Network`, `Parse`, `OfflineMiss`.
  - [x] 11.3 Schema tests against JSON fixtures captured from the real backend responses (stored under `src/test/fixtures/`), plus a float-money rejection test.
  - [x] 11.4 `lib/canonical.ts` (sorted keys, no whitespace, integers only) with tests.
  - [x] 11.5 Offline resolution in `lib/api.ts`: `VITE_OFFLINE_DEMO`, network-error fallback to the bundle, `OfflineMiss`; unit tests with a fake bundle.
  - _Requirements: 2.1, 2.6, 13.1–13.6_

- [x] 12. Demo bundle generator (`scripts/make_demo_bundle.py`)
  - [x] 12.1 Run the fixed demo request list in-process against the app and write `frontend/public/demo-bundle/index.json` plus response files (canonical bytes, request bodies in the index).
  - [x] 12.2 Backend test that the script output is deterministic and covers every request.
  - [x] 12.3 Ask Dion to run the script, or run it as a non-server command; commit the generated bundle after a review for secrets and personal data (none expected).
  - [x] 12.4 Frontend test: `canonical.ts` reproduces every bundle key from its request body.
  - _Requirements: 13.1, 15.2_

- [x] 13. Design tokens and shared components
  - [x] 13.1 Tailwind `@theme` tokens (warm neutrals, deep green, contrast-checked) and base styles (16 px, focus ring, reduced motion).
  - [x] 13.2 `MoneyText`, `PercentText`, `HoursText`, `EngineLabel` with tests.
  - [x] 13.3 `SourceBadge` (official, reference estimate, yours, plus stale marker) with icon and text, tests.
  - [x] 13.4 `AuditFooter` (price_snapshot_id, period, province), `Card`, `Skeleton`, `EmptyState`, `ErrorState` (retry).
  - [x] 13.5 `MissingPriceSheet` (lists commodities from a 409, price input, saves override), tests.
  - [x] 13.6 Original SVG icons and dish illustration placeholders created in the repo.
  - _Requirements: 2.3–2.5, 12.3, 12.4, 12.6, 13.4_

- [x] 14. i18n and copy rules
  - [x] 14.1 `i18n/index.ts` with `t(key, params)`, language context and persistence.
  - [x] 14.2 `id.json` and `en.json` for all screens written as each screen is built; start with shell, onboarding and shared components.
  - [x] 14.3 `npm run lint:copy` fails on banned words in both files; tests for the script (a deliberately bad fixture).
  - [x] 14.4 Test that both files have identical keys.
  - _Requirements: 11.1–11.4_

- [x] 15. Local state
  - [x] 15.1 `storage.ts` (versioned keys, safe parse, reset) and the store helper on `useSyncExternalStore`.
  - [x] 15.2 `profile`, `swaps`, `wishlist`, `language` stores with tests (including corrupted JSON recovery).
  - _Requirements: 3.7, 6.4, 6.5, 10.4_

- [x] 16. App shell
  - [x] 16.1 Router, layout, bottom navigation (5 items, 44 px targets), header with language toggle and settings link.
  - [x] 16.2 Offline indicator ("Mode demo offline") and pinned snapshot display.
  - [x] 16.3 Redirect to `/mulai` when no profile exists.
  - [x] 16.4 Settings screen: language, reset local data (with confirmation), about/data sources.
  - _Requirements: 12.1, 13.2_

## Screens

- [x] 17. Onboarding (`app/onboarding`)
  - [x] 17.1 Step container with progress and thumb-zone Back/Next.
  - [x] 17.2 Step 1 province, step 2 adults/children (child factor kept at the default shown as a note).
  - [x] 17.3 Step 3 food budget and lauk & sayur envelope with the "envelope ≤ food budget" check and explanation text.
  - [x] 17.4 Step 4 dish gallery from `GET /recipes`, multi-select, "perlu harga" tag for unpriced dishes.
  - [x] 17.5 Step 5 optional income, installments (single or range) and working hours per month.
  - [x] 17.6 "Pakai keluarga demo" prefill from `GET /demo/household`.
  - [x] 17.7 Component tests: required steps, envelope validation, skip step 5, demo prefill, no bank fields.
  - _Requirements: 3.1–3.8_

- [x] 18. Bulan ini (`microapps/dapur/BulanIni`)
  - [x] 18.1 `useDishRanking` hook calling `POST /dishes/ranking` with the profile.
  - [x] 18.2 Ranked list rows (cost now, change, percent, direction icon plus text) in API order; "Perlu harga bahan" section.
  - [x] 18.3 Loading, error, offline-saved states.
  - [x] 18.4 Component tests with the ranking fixture (order preserved, formatted values, unpriced section).
  - _Requirements: 4.1–4.5_

- [ ] 19. Dish detail (`microapps/dapur/DishDetail`)
  - [ ] 19.1 Delta and drivers view with source badges, `EngineLabel`, audit footer.
  - [ ] 19.2 Explanation block using `POST /explain` (kind `dish_delta`), provider tag, silent omission on failure.
  - [ ] 19.3 Component tests with the telur balado fixture (cabai merah keriting driver first).
  - _Requirements: 5.1–5.4_

- [ ] 20. Swaps (`microapps/dapur/SwapCard`)
  - [ ] 20.1 Fetch swaps, monthly impact per swap, and movers; join the swapped-in commodity's market change by id.
  - [ ] 20.2 Accept (stores choice, shows cost after from the API) and skip (hidden, "Lihat lagi" restores).
  - [ ] 20.3 Component tests: accept/skip persistence, no client-side totals.
  - _Requirements: 6.1–6.6_

- [ ] 21. Month plan (`microapps/dapur/PlanView`, `ShoppingList`)
  - [ ] 21.1 Summary card: before (`baseline_total`), after (`total`), envelope, change count, feasible or shortfall.
  - [ ] 21.2 Change list built from structured fields and names (`/commodities`, `/recipes`), API order.
  - [ ] 21.3 Slot list grouped by week with dish names.
  - [ ] 21.4 Weekly shopping list with week picker, per-line badge and total.
  - [ ] 21.5 Copy: plan covers lauk, sayur and staples only; neutral infeasible message.
  - [ ] 21.6 Component tests (feasible with changes, within envelope, infeasible).
  - _Requirements: 7.1–7.6_

- [ ] 22. Dompet (`microapps/dompet`)
  - [ ] 22.1 Fetch Breathing Room twice (spend = `baseline_total`, spend = plan `total`).
  - [ ] 22.2 Card with before/after, envelope breakdown, conservative label for ranges.
  - [ ] 22.3 Empty state when income or installments are missing.
  - [ ] 22.4 Component tests.
  - _Requirements: 8.1–8.5_

- [ ] 23. Radar Pasar (`microapps/radar`)
  - [ ] 23.1 Fetch movers (previous period = the earlier demo snapshot) and show rows, badges, total impact, honest period label.
  - [ ] 23.2 "Belum ada harga" section from `missing`.
  - [ ] 23.3 Component tests.
  - _Requirements: 9.1–9.5_

- [ ] 24. Tunda Dulu (`microapps/tunda`)
  - [ ] 24.1 Add item form (name, price) stored locally.
  - [ ] 24.2 Fetch hours of work in one batch call; "estimate from household income" note; ask for income when missing.
  - [ ] 24.3 Seven-day countdown (date arithmetic only) and the day-7 actions.
  - [ ] 24.4 Component tests with fake timers.
  - _Requirements: 10.1–10.6_

## PWA, quality, demo

- [ ] 25. PWA and offline
  - [ ] 25.1 `vite-plugin-pwa`: manifest (name, tagline, theme), original icons (192, 512, maskable), precache shell and demo bundle.
  - [ ] 25.2 Offline behavior test (Vitest): live failure falls back to the bundle; non-demo input shows `OfflineMiss`.
  - [ ] 25.3 `npm run build:demo` produces a build that works with no backend.
  - _Requirements: 12.2, 13.1–13.3_

- [ ] 26. Accessibility pass
  - [ ] 26.1 Check contrast tokens against WCAG 2.2 AA and record the ratios in `docs/KIRO_USAGE.md`.
  - [ ] 26.2 Keyboard and screen-reader labels on every interactive element (jsx-a11y clean).
  - [ ] 26.3 Reduced-motion and 44 px target checks in component tests.
  - _Requirements: 12.1, 12.3–12.5_

- [ ] 27. Playwright smoke test
  - [ ] 27.1 `playwright.config.ts`: project `offline-demo` (baseURL `http://127.0.0.1:4173`, viewport 390×844), project `live` (port 5173, `E2E_LIVE=1`), no `webServer` start.
  - [ ] 27.2 Ask Dion to run `npx playwright install chromium` once.
  - [ ] 27.3 `e2e/demo.spec.ts`: demo household onboarding → Bulan ini → telur balado drivers → accept swap → plan with changes → Dompet before/after → Radar → Tunda hours.
  - [ ] 27.4 Assertions read expected values from the demo bundle and format them with the production formatter; no numbers computed in the test.
  - [ ] 27.5 axe check on every visited screen (no serious or critical violations).
  - [ ] 27.6 Ask Dion to start `jalankan-frontend.cmd demo`, then run `npm run e2e`; read and report the result.
  - _Requirements: 15.1–15.4_

- [ ] 28. Video values and notes
  - [ ] 28.1 `scripts/make_video_values.py` reads the demo bundle and snapshot files and writes `docs/submission/video_values.json` for every placeholder in the script (engine-sourced; bps via the engine rule).
  - [ ] 28.2 Compare to `docs/submission/VIDEO_SCRIPT.md` and write every mismatch to `docs/submission/VIDEO_NOTES.md` (for example sayur asam +1,93% vs the pitch, "fourteen percent" vs −13,96%, 5 vs 8 dishes).
  - [ ] 28.3 Optional: capture 390×844 screenshots during the e2e run into `docs/submission/screens/` for the video.
  - _Requirements: 15.5, 15.6_

- [ ] 29. Docs and wrap-up
  - [ ] 29.1 README: run instructions (backend, frontend, demo mode, e2e), Node requirement.
  - [ ] 29.2 `docs/KIRO_USAGE.md`: notes on this spec, the opaque money type, hooks used.
  - [ ] 29.3 Final full runs: backend suite, `npm run lint`, `npm run test`, `npm run build`, e2e result from Dion. Log in `docs/HACKATHON_LOG.md`.
  - _Requirements: 15.1–15.6_
