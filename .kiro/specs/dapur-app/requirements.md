# Requirements: Dapur App (Cukup mobile-first PWA)

## Introduction
The Cukup frontend is an installable, mobile-first PWA (Vite + React 19 + TypeScript + Tailwind v4, folder `frontend/`) that presents the output of the deterministic Cukup Engine. It covers the hackathon demo path: onboarding, "Bulan ini" (this month) dish ranking, dish detail with cost drivers, swaps, month plan, Dompet "Breathing Room", Radar Pasar and Tunda Dulu. The frontend never computes money. Every rupiah, percent and hour it shows is an integer returned by the backend API.

The engine pieces the frontend needs and that do not exist yet (Dompet, Tunda Dulu, dish ranking, swap monthly impact, plan baseline total, change details, commodity names, a separate "lauk & sayur" planner envelope) are specified here as backend requirements (Requirement 14).

Glossary
- **Engine**: `backend/app/engine/`, the only place money is computed.
- **Lauk & sayur envelope**: the monthly amount the planner works against for dishes and staples. It is part of, and separate from, the household's total monthly food budget.
- **Food budget**: total monthly food spending the household entered in onboarding (demo: Rp3.000.000).
- **Breathing Room** (*ruang napas*): income minus fixed installments minus all envelopes.
- **Money value**: any rupiah amount, percent (basis points) or work-hours figure shown to the user.
- **Demo bundle**: pre-generated API responses for the demo household, shipped with the app for offline use.
- **Opaque money type**: a TypeScript type for money that does not allow arithmetic.

---

### Requirement 1: Tooling preflight
**User story:** As the developer, I want the project to stop early and tell me what to install, so that I don't debug a broken toolchain.

**Acceptance criteria**
1. WHEN frontend work begins THE SYSTEM SHALL run `node --version` and `npm --version` before creating any frontend file.
2. IF Node.js is missing or older than version 20.19 THEN THE SYSTEM SHALL stop the frontend work and print install instructions, without creating `frontend/`.
3. THE SYSTEM SHALL provide `jalankan-frontend.cmd` at the repository root that installs dependencies on first run and starts the dev server, matching `jalankan-backend.cmd`.
4. THE SYSTEM SHALL NOT start long-running servers from agent tasks; it SHALL print the command for Dion to run.

### Requirement 2: Money display rules (frontend never computes money)
**User story:** As a judge or auditor, I want every number on screen to come from the engine, so that I can trust and trace it.

**Acceptance criteria**
1. THE SYSTEM SHALL parse API money fields (rupiah, basis points, minutes) into opaque money types in `lib/api.ts`, and THE SYSTEM SHALL fail type-checking on any arithmetic applied to those types outside the formatting helpers.
2. THE SYSTEM SHALL format rupiah as `Rp 46.000` and basis points as percent (`608` → `6,08%` in Indonesian, `6.08%` in English) using integer operations only, never floating point.
3. THE SYSTEM SHALL show an "engine" label (`EngineLabel`) with every money value, or once per card where every value in it comes from the engine.
4. THE SYSTEM SHALL show a source badge (`official`, `reference_estimate`, `yours`) next to every ingredient price, plus a staleness badge when the API reports `is_stale`.
5. THE SYSTEM SHALL show `price_snapshot_id`, `period` and `province` of the data on screen in a small audit footer.
6. WHEN an API response contains a money field that is not an integer THE SYSTEM SHALL reject the response and show the error state instead of displaying the value.
7. THE SYSTEM SHALL order lists (dishes, movers, changes) exactly as the API returns them.

### Requirement 3: Onboarding
**User story:** As Sari, I want to set up in about two minutes without connecting a bank, so that I can see my dishes right away.

**Acceptance criteria**
1. THE SYSTEM SHALL present onboarding in at most five steps: (1) province, (2) adults and children, (3) monthly food budget and "lauk & sayur" envelope, (4) favorite dishes from a visual gallery, (5) optional income, fixed installments and working hours per month.
2. THE SYSTEM SHALL require steps 1 to 4 and allow step 5 to be skipped.
3. THE SYSTEM SHALL accept income and fixed installments either as one amount or as a range (low and high).
4. THE SYSTEM SHALL require the lauk & sayur envelope for every household; WHEN the user taps "Pakai keluarga demo" THE SYSTEM SHALL prefill it from the demo household, and otherwise THE SYSTEM SHALL leave it empty with a short explanation of what it covers.
5. IF the lauk & sayur envelope is greater than the monthly food budget THEN THE SYSTEM SHALL block the step with a message and SHALL NOT submit it.
6. THE SYSTEM SHALL offer a "Pakai keluarga demo" action that fills onboarding from the demo household returned by the API.
7. THE SYSTEM SHALL store the profile on the device only and SHALL NOT ask for bank, e-wallet or account credentials.
8. WHEN a favorite dish needs an ingredient that has no price THE SYSTEM SHALL show which ingredient is missing and let the user enter their own market price, which is then badged `yours`.

### Requirement 4: "Bulan ini" home card
**User story:** As Sari, I want to see which of my dishes changed most in cost this month, so that I know where to look.

**Acceptance criteria**
1. WHEN onboarding is complete THE SYSTEM SHALL show the household's favorite dishes ranked by month-over-month cost change, in the order returned by the API.
2. THE SYSTEM SHALL show for each dish the cost per family meal now, the change in rupiah, the change in percent, and an up, down or flat indicator that does not rely on color alone.
3. THE SYSTEM SHALL list dishes that cannot be priced separately, naming the missing ingredients and offering to enter a price.
4. THE SYSTEM SHALL use neutral wording such as "harga berubah" and SHALL NOT use shaming wording (Requirement 11).
5. WHEN the user taps a dish THE SYSTEM SHALL open its detail view.

### Requirement 5: Dish detail and cost drivers
**User story:** As Sari, I want to see exactly which ingredients made a dish more expensive, so that I can decide what to change.

**Acceptance criteria**
1. THE SYSTEM SHALL show the dish cost for both periods, the change in rupiah and percent, and the ingredient drivers in the order returned by the API.
2. THE SYSTEM SHALL show for each driver its contribution in rupiah, with a source badge, and SHALL show a plain-language explanation obtained from the explain endpoint.
3. THE SYSTEM SHALL label the explanation with its provider (`template` or `llm`) and SHALL show the engine numbers beside it.
4. IF the explain request fails THEN THE SYSTEM SHALL show the dish detail without the explanation.

### Requirement 6: Swap suggestions
**User story:** As Sari, I want swap ideas that keep my dish recognisable but cheaper, so that my family barely notices.

**Acceptance criteria**
1. THE SYSTEM SHALL show only swaps with positive savings, as returned by the API, with the flavor note.
2. THE SYSTEM SHALL show for each swap the dish cost before and after per family meal, and the monthly impact returned by the API.
3. WHEN the swapped-in ingredient has a price change in the market movers data THE SYSTEM SHALL show that change next to the swap.
4. WHEN the user accepts a swap THE SYSTEM SHALL store the choice on the device and show the dish cost after the swap, taken from the API.
5. WHEN the user skips a swap THE SYSTEM SHALL hide that swap for this month and keep it recoverable from a "Lihat lagi" action.
6. THE SYSTEM SHALL NOT tell the user to eat less or to cook less food.

### Requirement 7: Month plan view
**User story:** As Sari, I want a month of dishes that fits my lauk & sayur envelope with few changes, so that I stay within budget without a new routine.

**Acceptance criteria**
1. THE SYSTEM SHALL show the plan total before changes, the plan total after changes, the lauk & sayur envelope, and the number of changes, all from the API.
2. THE SYSTEM SHALL list the applied changes in API order, each with its savings and a readable description built from the names returned by the API.
3. IF the plan is not feasible THEN THE SYSTEM SHALL show the shortfall from the API and a neutral message that other adjustments are needed.
4. WHEN the baseline total is within the envelope THE SYSTEM SHALL say so and show zero changes.
5. THE SYSTEM SHALL show the month as a calendar-style list of slots with dish names, and a weekly shopping list for a selected week, with its total and a source badge per line.
6. THE SYSTEM SHALL state that the plan covers dishes and staples only, separate from the total food budget.

### Requirement 8: Dompet "Breathing Room"
**User story:** As Sari, I want to see how much room I have left each month, so that I can make decisions calmly.

**Acceptance criteria**
1. WHEN income and fixed installments were entered THE SYSTEM SHALL show Breathing Room from the API, with the envelopes it is based on.
2. WHEN the plan changes THE SYSTEM SHALL show Breathing Room before and after the plan changes, both from the API.
3. WHEN income was entered as a range THE SYSTEM SHALL label the figure as conservative and show the basis returned by the API.
4. IF income or installments were not entered THEN THE SYSTEM SHALL show an invitation to add them and SHALL NOT show a number.
5. THE SYSTEM SHALL use the wording "ruang napas" and SHALL NOT judge the user's spending.

### Requirement 9: Radar Pasar
**User story:** As Sari, I want to see which of my ingredients changed price and what that means for my menu, so that I can react early.

**Acceptance criteria**
1. THE SYSTEM SHALL show price movers for the household's ingredients, in API order, with the old price, new price, change in rupiah and percent, and the rupiah impact on the plan.
2. THE SYSTEM SHALL label the comparison period honestly (for example "Oktober ke November 2026") and SHALL NOT call monthly data "weekly".
3. THE SYSTEM SHALL list ingredients without a price in one of the periods in a separate "Belum ada harga" section.
4. THE SYSTEM SHALL show a source badge and staleness badge per ingredient.
5. THE SYSTEM SHALL show the total impact on the plan from the API.

### Requirement 10: Tunda Dulu (wait first)
**User story:** As Sari, I want to pause an impulse purchase for seven days and see its price in hours of work, so that I can decide with a clear head.

**Acceptance criteria**
1. THE SYSTEM SHALL let the user add a wishlist item with a name and a price.
2. THE SYSTEM SHALL show for each item the price in hours of work from the API, using the user's monthly income and working hours per month.
3. THE SYSTEM SHALL show a seven-day cooling-off countdown per item, and after seven days SHALL offer "Masih mau beli" and "Lepas" without judgement.
4. THE SYSTEM SHALL store the wishlist on the device only.
5. IF no income was entered THEN THE SYSTEM SHALL ask for income before showing hours, and SHALL still allow adding items.
6. THE SYSTEM SHALL describe the hours figure as an estimate based on the entered income.

### Requirement 11: Language and copy rules
**User story:** As an Indonesian family, I want warm, respectful language, so that the app supports me and does not judge me.

**Acceptance criteria**
1. THE SYSTEM SHALL provide all user-facing text in Bahasa Indonesia (default) and English, switchable at any time, with the choice stored on the device.
2. THE SYSTEM SHALL NOT use the words "boros", "irit" or "hemat" (or English equivalents "wasteful", "frugal", "cheapskate") in any UI copy.
3. THE SYSTEM SHALL prefer "cukup", "tukar pintar" and "ruang napas".
4. THE SYSTEM SHALL fail the build when a banned word appears in `i18n/id.json` or `i18n/en.json`.
5. THE SYSTEM SHALL NOT present medical, nutrition or investment advice.

### Requirement 12: Mobile, PWA, accessibility
**User story:** As a user at the market with one hand free, I want the app to work well on my phone, so that I can use it there.

**Acceptance criteria**
1. THE SYSTEM SHALL be designed for a 390×844 viewport, with primary actions reachable by one thumb and touch targets of at least 44×44 CSS pixels.
2. THE SYSTEM SHALL be installable as a PWA with a web manifest, original icons and a service worker.
3. THE SYSTEM SHALL meet WCAG 2.2 AA contrast for text and SHALL NOT convey meaning by color alone.
4. THE SYSTEM SHALL support keyboard navigation and screen-reader labels on every interactive element.
5. THE SYSTEM SHALL respect the user's reduced-motion setting.
6. THE SYSTEM SHALL use original icons and images only.

### Requirement 13: Offline demo and error states
**User story:** As a judge on a bad network, I want the demo to work offline, so that I can see the whole flow.

**Acceptance criteria**
1. THE SYSTEM SHALL ship a demo bundle of API responses for the demo household, generated from the backend, and SHALL serve it when the network is unavailable or when built with `VITE_OFFLINE_DEMO=1`.
2. WHILE serving the demo bundle THE SYSTEM SHALL show a visible "Mode demo offline" indicator and the pinned `price_snapshot_id`.
3. IF a request for non-demo input cannot be answered offline THEN THE SYSTEM SHALL show a message that a connection is needed and SHALL NOT invent a value.
4. WHEN the API returns HTTP 409 (missing price) THE SYSTEM SHALL list the missing ingredients and offer to enter a price.
5. WHEN the API returns HTTP 422 THE SYSTEM SHALL show the field-level message next to the input that caused it.
6. WHEN a request fails with a network error THE SYSTEM SHALL offer retry and SHALL keep the last successful data on screen, marked as saved.

### Requirement 14: Backend additions
**User story:** As the frontend, I want the missing numbers to come from the engine, so that no money is computed on the device.

**Acceptance criteria**
1. THE SYSTEM SHALL add `baseline_total` (plan total before changes) to the planner output, such that `total == baseline_total − Σ change.savings`, and SHALL add structured detail fields to each applied change (recipe id, from and to commodity, slot index, replacement recipe id).
2. THE SYSTEM SHALL add a `dompet` engine module with `breathing_room(income, fixed_installments, envelopes)` and `food_envelopes(food_budget, lauk_sayur_envelope, lauk_sayur_spend)`, exposed through `POST /api/v1/dompet/breathing-room`, with unit and property tests.
3. THE SYSTEM SHALL add a `tunda` engine module with `hours_of_work(price, monthly_income, work_hours_per_month)`, exposed through `POST /api/v1/tunda/hours-of-work`, with unit and property tests.
4. THE SYSTEM SHALL add `POST /api/v1/dishes/ranking`, returning dish cost changes sorted by the engine, with unpriced dishes reported separately instead of failing the request.
5. THE SYSTEM SHALL add `POST /api/v1/swaps/monthly-impact`, returning savings per meal, occurrences in the plan and monthly savings computed by the engine.
6. THE SYSTEM SHALL add `GET /api/v1/commodities` returning ids, names and base units.
7. THE SYSTEM SHALL separate the planner budget from the total food budget: the planner uses the lauk & sayur envelope, and the demo household file SHALL contain `food_budget`, `lauk_sayur_envelope`, income, fixed installments, working hours per month and the planner settings.
8. THE SYSTEM SHALL remove the `NotImplementedError` stubs for Dompet and Tunda Dulu from `budget.py`, because the new modules replace them.
9. THE SYSTEM SHALL keep all new backend money arithmetic in `backend/app/engine/`, with every new public function documented with units.
10. THE SYSTEM SHALL keep responses byte-deterministic and carry `currency` on every response that contains money.

### Requirement 15: Demo path verification
**User story:** As a hackathon judge, I want the demo path to run end to end, so that I can trust the submission.

**Acceptance criteria**
1. THE SYSTEM SHALL include a Playwright smoke test at 390×844 that runs the demo path: onboarding with the demo household → "Bulan ini" ranking → telur balado driver breakdown → accept a swap → month plan with changes → Breathing Room → Radar Pasar → Tunda Dulu hours of work.
2. THE SYSTEM SHALL assert displayed money values against the engine output in the demo bundle, not against numbers computed in the test.
3. THE SYSTEM SHALL run the smoke test against the offline demo build without a backend, and SHALL offer a live variant against the running backend.
4. THE SYSTEM SHALL run an automated accessibility check (axe) on each demo screen.
5. THE SYSTEM SHALL produce the values for every placeholder in `docs/submission/VIDEO_SCRIPT.md` (`{telur_balado_delta_pct}`, `{swap_saving}`, `{plan_total_before}`, `{plan_total_after}`, `{n_changes}`, `{hours}`) from a script that reads the demo bundle.
6. THE SYSTEM SHALL record any difference between the video script text and the engine output in `docs/submission/VIDEO_NOTES.md` instead of changing numbers by hand.

---

## Decisions (Dion + Claude, 2026-11-24)
1. **Demo lauk & sayur envelope** = Rp1.300.000 (baseline demo plan costs Rp1.391.358, so the plan needs changes).
2. **Demo planner settings**: 30 days, 2 slots per day, max 3 per dish per week, rice (`beras_medium_1`) 150 g per portion per day.
3. **Working hours per month default** = 173 (Kepmenaker KEP.102/MEN/VI/2004: hourly wage = 1/173 of monthly wage). Source recorded in `docs/DATA_SOURCES.md`. Editable in onboarding step 5.
4. **Income for "hours of work"** is the household income entered in onboarding, labeled as an estimate and editable.
5. **Demo uses the 5 fully priced dishes.** No `kecap_manis` price for now; the video script is adjusted to 5 dishes (see `VIDEO_NOTES.md`).
6. **Engine values are authoritative.** Percentages in `product.md` and the pitch ("sayur asam +38%") are illustrative.
7. **Protein share in the planner** is not implemented before the demo. Tempe is a plant protein, so the chicken-to-tempe swap is acceptable for the demo.
8. **Envelope for non-demo households** stays empty and required; the product does not invent a default.

## Open questions
- Protein share in the planner (engine Req 7.6) remains open after the demo.
- Whether to derive a suggested lauk & sayur envelope in the engine later.