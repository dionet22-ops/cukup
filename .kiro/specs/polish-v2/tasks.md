# Implementation Plan: polish-v2

## Overview

This plan fixes findings C01 to C10 from the 2026-11-26 external review, in the order Dion specified: red reproduction tests first, engine fixes, demo bundle regeneration, plan lifecycle, demo isolation, visual direction and layout, copy and sources, landing, Playwright, final verification. Python (Engine, API, Hypothesis) and TypeScript (React, Vitest, fast-check, Playwright) are used, as stated in the design.

Each group ends with a checkpoint. Checkpoints are the last sub-task of each group and are not scheduled in the dependency graph.

## Tasks

- [x] 1. Reproduce C02, C01, C03 with failing tests (red first)
  - [x] 1.1 Write the red regression test for C02 (shopping quantity basis)
    - Create `backend/tests/unit/test_shopping_family_qty.py`.
    - Fictional fixture: `total_qty_base` 140 g, price Rp99.200 per kg, `portion_factor_permille` 3000. Assert `qty_family_base == 420` and `cost == 41_664`.
    - Also assert that `total_qty_base` is still 140 (unchanged one-adult quantity).
    - The test must fail on the current code because `ShoppingLine` has no `qty_family_base`. Do not fix anything in this task.
    - _Requirements: 1.1, 1.2, 1.4, 1.8, 1.9_

  - [x] 1.2 Write the red regression test for C01 (money card values)
    - Create `frontend/src/microapps/dapur/BulanIni.c01.test.tsx`.
    - Use a fictional fixture where the Cooking_Budget_Balance and the Household_Balance have different integer values. Do not use any real profile value.
    - Render the Bulan_Ini_Screen with mocked API responses and assert that the cooking-budget card and the household card show different values and different labels.
    - It must fail on the current code, where the household value sits under the "Amplop lauk & sayur" label.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.11, 2.12_

  - [x] 1.3 Write the red regression test for C03 (preview and active plan)
    - Create `frontend/src/state/activePlan.c03.test.ts` and `frontend/src/microapps/dompet/Dompet.c03.test.tsx`.
    - Case A: opening and closing a Suggestion_Preview leaves plan, shopping lists and Dompet values unchanged.
    - Case B: after accepting one of several swaps, the displayed total equals the total implied by the accepted subset, not the planner's greedy total.
    - Case C: the Dompet_Screen shows no entry matching "Ganti slot" followed by a number.
    - Use fictional fixtures only. Do not fix anything in this task.
    - _Requirements: 3.1, 3.3, 3.11, 3.15_

  - [x] 1.4 Run the red tests, show the output, and record the result
    - State "Executing spec task polish-v2 1.4" before running.
    - Run `python scripts/hooks/engine_guard.py tests/unit/test_shopping_family_qty.py` as one command, then read `test_output.txt`.
    - Run the two frontend files with `npx.cmd vitest run <file>`, one command per call.
    - Show each failing output in the chat before any fix is written. If a Hypothesis test fails, show its minimal falsifying example.
    - For a finding that does not fail, record "not reproduced" in `docs/HACKATHON_LOG.md` with the fixture, the command, and the observed output.
    - Append a dated entry (YYYY-MM-DD) with the status of C01, C02, C03 reproduction.
    - _Requirements: 1.9, 2.11, 2.12, 3.15, 15.6_

  - [x] 1.5 Checkpoint - red tests shown and recorded
    - Ensure the red results are shown and logged, ask the user if questions arise.

- [x] 2. Engine fixes and money card contracts
  - [x] 2.1 Add `qty_family_base` to `ShoppingLine` and validate inputs
    - In `backend/app/engine/shopping.py`, add `qty_family_base = div_round_half_up(total_qty_base * portion_factor_permille, 1000)`.
    - Compute `cost` from `qty_family_base` with one rounding per line. Keep `total_qty_base` unchanged and the list total as the sum of line costs.
    - Raise `EngineValidationError` for negative `portion_factor_permille` or negative `total_qty_base`. Return no partial list.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.12_

  - [x] 2.2 Write property test for shopping line basis
    - **Property 1: Shopping line quantity and cost share one portion-scaled basis**
    - Extend `backend/tests/property/test_shopping_property.py`, at least 100 examples.
    - **Validates: Requirements 1.1, 1.2, 1.4, 1.6**

  - [x] 2.3 Write property test for shopping total reconciliation
    - **Property 2: Shopping list total equals the sum of its line costs exactly**
    - Extend `backend/tests/property/test_shopping_property.py` (after 2.2), at least 100 examples.
    - **Validates: Requirements 1.3, 1.7**

  - [x] 2.4 Add metric discriminators to the API responses
    - In `backend/app/api/routes.py`, add `"metric": "cooking_budget_balance"` to `/budget/impact` and `"metric": "household_balance"` to `/dompet/breathing-room`.
    - Keep `"currency": "IDR"` and `price_snapshot_id` on every money response. Update `schemas.py` if response models are declared.
    - Confirm `qty_family_base` flows through `serialize.py` without a schema change.
    - _Requirements: 2.2, 2.3, 8.10_

  - [x] 2.5 Write API unit tests for the new fields
    - Add to `backend/tests/unit/`: the `metric` values, `qty_family_base` presence, HTTP 422 for negative inputs, `currency` and `price_snapshot_id` present.
    - _Requirements: 1.12, 2.2, 2.3, 8.10_

  - [x] 2.6 Add frontend contract files for money cards
    - Update `frontend/src/lib/schemas.ts`: `qty_family_base` on the shopping line, `metric` literals on budget impact and breathing room.
    - Create `frontend/src/lib/metrics.ts` (label, scope, period, engine field, API call per card) and `frontend/src/lib/moneyCard.ts` with `shortfallDisplay(remaining)`.
    - _Requirements: 2.1, 2.2, 2.3, 2.6_

  - [x] 2.7 Fix C01 wiring in Bulan ini and Uang
    - `BulanIni.tsx` calls `/budget/impact` for the cooking-budget card and `/dompet/breathing-room` for the household card, both through `metrics.ts`.
    - `Dompet.tsx` uses the same table. Show rice included or excluded next to the budget labels, show Shortfall wording without a minus sign, list the recorded items behind the household balance, and show "not available" when income is skipped.
    - Add i18n keys in `id.json` and `en.json`. The task 1.2 test must now pass.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.10_

  - [x] 2.8 Write property test for shortfall display
    - **Property 3: Shortfall display never carries a minus sign**
    - Create `frontend/src/lib/moneyCard.property.test.ts` with fast-check, `numRuns: 100`.
    - **Validates: Requirements 2.6**

  - [x] 2.9 Write property test for unaccepted suggestions and balances
    - **Property 4: An unaccepted Suggestion never changes either balance**
    - Add to `frontend/src/lib/moneyCard.property.test.ts` (after 2.8), `numRuns: 100`.
    - **Validates: Requirements 2.8**

  - [x] 2.10 Enforce engine coverage of at least 95 percent
    - Configure the coverage gate for `backend/app/engine/` (pytest-cov in `backend/pyproject.toml` and `scripts/hooks/engine_guard.py`) so a result under 95 percent fails.
    - Run `python scripts/hooks/engine_guard.py`, then read `test_output.txt`. Add tests for any uncovered engine branch.
    - _Requirements: 14.7, 1.12_

  - [x] 2.11 Checkpoint - engine and money cards
    - Ensure all tests pass, ask the user if questions arise. Append a dated entry to `docs/HACKATHON_LOG.md`.

- [x] 3. Demo bundle regeneration
  - [x] 3.1 Make bundle generation fail safely
    - In `scripts/make_demo_bundle.py`, write to a temporary directory and replace `frontend/public/demo-bundle/` only after every request succeeds.
    - On failure exit non-zero, name the failing step, and leave the committed bundle unchanged.
    - _Requirements: 14.8, 14.2, 14.3_

  - [x] 3.2 Regenerate the demo bundle from the Engine
    - Run `uv run --project backend python scripts/make_demo_bundle.py` as one command.
    - Confirm each group has `price_snapshot_id` and `"currency": "IDR"`, all money values are integers, and `qty_family_base` is present.
    - _Requirements: 14.1, 14.2, 14.3_

  - [x] 3.3 Write the byte-compare test for the bundle
    - Create `backend/tests/unit/test_demo_bundle_sync.py`: regenerate in a temp directory and fail if any byte differs from the committed bundle.
    - _Requirements: 14.4_

  - [x] 3.4 Record number differences and guard production code
    - Compare the regenerated numbers with the brief examples (Rp20.503, Rp17.577, Rp17.550, Rp13.971 to Rp14.821, Rp1.300.000, Rp148.956). Append a dated entry to `docs/HACKATHON_LOG.md` with each brief number, the Engine number, and the difference in rupiah.
    - Add a test that scans `backend/app` and `frontend/src` for the literal brief numbers and fails if any is found.
    - _Requirements: 14.5, 14.6_

  - [x] 3.5 Checkpoint - demo bundle
    - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Plan lifecycle and one active plan
  - [x] 4.1 Implement `deriveActivePlan`
    - Create `frontend/src/state/activePlan.ts`: a pure function over the plan response, shopping responses per week, and `swapsStore` decisions, returning one `ActivePlanView`.
    - Make accept idempotent per Suggestion. Recompute dependent decisions after an undo, discarding those the Engine reports invalid.
    - Keep the existing `swaps.ts` functions. The Case A and B tests from task 1.3 must pass.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.8_

  - [x] 4.2 Write property test for preview
    - **Property 5: Suggestion_Preview is a no-op on the Active_Plan**
    - Create `frontend/src/state/activePlan.p5.property.test.ts`, `numRuns: 100`.
    - **Validates: Requirements 3.1**

  - [x] 4.3 Write property test for reject
    - **Property 6: Reject is a no-op on the Active_Plan**
    - Create `frontend/src/state/activePlan.p6.property.test.ts`, `numRuns: 100`.
    - **Validates: Requirements 3.4**

  - [x] 4.4 Write property test for accept then undo
    - **Property 7: Accept then undo restores the prior Active_Plan**
    - Create `frontend/src/state/activePlan.p7.property.test.ts`, `numRuns: 100`.
    - **Validates: Requirements 3.5, 3.13**

  - [x] 4.5 Write property test for idempotent accept
    - **Property 8: Repeated accept is idempotent**
    - Create `frontend/src/state/activePlan.p8.property.test.ts`, N from 1 to 10, `numRuns: 100`.
    - **Validates: Requirements 3.8, 3.14**

  - [x] 4.6 Write property test for reload
    - **Property 9: Reload reproduces the same Active_Plan from recorded Decisions**
    - Create `frontend/src/state/activePlan.p9.property.test.ts`, `numRuns: 100`.
    - **Validates: Requirements 3.7**

  - [x] 4.7 Wire Rencana to the active plan
    - `Rencana.tsx` reads `deriveActivePlan`. On accept show "Perubahan diterapkan. Rencana dan daftar belanja diperbarui." and "Batalkan". Preview is labelled "Usulan · belum diterapkan".
    - On a failed action keep the previous plan and decisions, show a retry error, and do not show the success message.
    - If the total still exceeds the Cooking_Budget, show that and the excess (total minus budget).
    - _Requirements: 3.1, 3.2, 3.4, 3.5, 3.8, 3.9, 3.10, 3.12_

  - [x] 4.8 Wire Minggu to the active plan
    - `Minggu.tsx` reads `deriveActivePlan` and shows `qty_family_base` with its unit, cost, source badge, and one total equal to the sum of line costs.
    - Add the note on a difference between the shopping total and the dish cost sum, naming per-line rounding, scope difference, or both, with the rupiah difference.
    - Accepting chicken to tempe adds tempe lines within 1 second. Undo removes them and restores the total.
    - _Requirements: 1.5, 1.10, 1.11, 3.3, 9.4, 9.7, 9.8, 9.9_

  - [x] 4.9 Wire Dompet to the active plan with a per-dish summary
    - `Dompet.tsx` reads `deriveActivePlan`. Show one summary entry per dish with accepted changes and an expandable detail list. Never show "Ganti slot N".
    - Task 1.3 Case C must pass.
    - _Requirements: 3.3, 3.11_

  - [x] 4.10 Wire Bulan ini to the active plan
    - `BulanIni.tsx` reads `deriveActivePlan` so all rupiah totals match the Engine total of the same plan version across screens.
    - _Requirements: 3.3, 3.7_

  - [x] 4.11 Write unit tests for cross-screen consistency and recompute
    - Cover dependent-decision recompute after undo, failure handling, and the same total on Rencana, Minggu, Uang, and Bulan ini.
    - _Requirements: 3.3, 3.6, 3.9_

  - [x] 4.12 Checkpoint - lifecycle
    - Ensure all tests pass, ask the user if questions arise. Append a dated entry to `docs/HACKATHON_LOG.md`.

- [x] 5. Demo isolation
  - [x] 5.1 Create the Demo_Slot storage namespace
    - Create `frontend/src/state/demoSlot.ts` with separate stores under `cukup.demo.*` for profile, swaps, wishlist, and overrides, an `isDemoActive` store, `enterDemo()`, and `exitDemo()`.
    - Demo values are never written to `cukup.profile.v1` or any other personal key.
    - _Requirements: 11.1, 11.3, 11.4, 11.7_

  - [x] 5.2 Route every screen through the active-slot hooks
    - Add `useActiveProfile()` and `useActiveSwaps()` (and wishlist and overrides equivalents) and replace direct personal-store reads in all screens. While demo is active no Personal_Profile value is read or shown.
    - Keep the React Query cache keys separate per slot.
    - _Requirements: 11.3, 11.5_

  - [x] 5.3 Add the demo badge and exit action
    - In `Shell.tsx`, show "Contoh fiktif" and an exit action on every screen while the Demo_Slot is active. Exit discards the slot and returns to the personal home screen, or to the first onboarding question if there is no profile.
    - Show the demo home screen within 1000 ms of "Try the demo family".
    - _Requirements: 6.10, 11.1, 11.2, 11.6_

  - [x] 5.4 Scope the Settings delete action and profile edits
    - `Settings.tsx` states which storage (Personal_Profile or Demo_Slot) will be deleted, deletes only after confirmation, and leaves all storage unchanged on cancel.
    - Profile edit lists the values to be recalculated before saving and keeps decisions, overrides, and wishlist items.
    - _Requirements: 11.8, 11.9_

  - [x] 5.5 Handle Demo_Slot write failures
    - On a write failure show an error that the demo could not be loaded or saved, leave Personal_Profile storage unchanged, and keep the user on the originating screen.
    - _Requirements: 11.10_

  - [x] 5.6 Write property test for demo isolation
    - **Property 15: Demo_Slot actions never alter Personal_Profile storage**
    - Create `frontend/src/state/demoSlot.property.test.ts`: sequences of 0 to 50 actions, with a seeded fictional personal profile, `numRuns: 100`.
    - **Validates: Requirements 11.3, 11.4, 11.5, 11.7, 11.11**

  - [x] 5.7 Checkpoint - demo isolation
    - Ensure all tests pass, ask the user if questions arise. Append a dated entry to `docs/HACKATHON_LOG.md`.

- [x] 6. Visual direction and layout
  - [x] 6.1 Define design tokens
    - In the Tailwind v4 theme (`frontend/src/index.css`): warm off-white page background (lightness above 90 percent, saturation below 15 percent), white cards, one green action colour, coral only for increases and warnings, at most one extra accent, Plus Jakarta Sans for all text.
    - Use one logo asset and one icon set across the app and landing.
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_

  - [x] 6.2 Build the responsive shell and navigation
    - Single column from 320 to 767 px. From 768 px, a centred container with a maximum width of 1200 px.
    - Bottom navigation pads by the bottom safe-area inset and the last content stays visible above it. Four tabs: Dapur, Pasar, Uang, Tunda. Settings uses the gear icon.
    - _Requirements: 5.1, 5.2, 5.8, 6.11, 7.9, 7.10_

  - [x] 6.3 Make money values and dish detail fit
    - `MoneyText` shows every digit and the "Rp" prefix with no truncation, at 200 percent zoom and in English. Dompet descriptions wrap at word boundaries only.
    - The dish detail number card sizes to its content, shows before, after, delta, period, "per makan keluarga", and a driver direction marker that does not rely on colour.
    - _Requirements: 5.4, 5.5, 5.6, 5.7, 6.12_

  - [x] 6.4 Build the Rencana Decision_Card
    - Show the badge "Usulan · belum diterapkan", old and new ingredient and dish as Display_Names, affected meal count and start and end dates, Potential_Savings, total after the change, "Terima perubahan", "Tetap pakai <old ingredient>", and "Bisa dibatalkan setelah diterima".
    - Show "one change is not enough" and the remaining gap when the total still exceeds the budget. No text may claim taste or nutrition is the same.
    - A missing Engine fact shows "tidak tersedia", disables "Terima perubahan", and shows no local substitute. The illustration must not push savings and actions below the fold at 390×844.
    - Put the enablement rule in a pure helper `decisionCardEnabled(facts)`.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.10, 4.11, 4.12_

  - [x] 6.5 Write property test for Decision_Card enablement
    - **Property 10: Decision_Card primary action is enabled iff every required fact is present**
    - Create `frontend/src/microapps/dapur/decisionCard.property.test.ts`, `numRuns: 100`.
    - **Validates: Requirements 4.12**

  - [x] 6.6 Add the budget bar limit marker
    - `Rencana.tsx` shows the Cooking_Budget, the plan total, and the balance. While over budget, the bar has a marker at the budget value and an overrun label, and is never plain 100 percent.
    - _Requirements: 4.8, 4.9_

  - [x] 6.7 Reorder Bulan ini hierarchy
    - Order: period, dominant impact number (largest font, signed, with percent), top two cost drivers, one suggestion with "Lihat perubahan", per-dish list, source line. Create `frontend/src/lib/driverSelection.ts` with `topDrivers(drivers, n)`.
    - Increase uses coral with an arrow or "+" marker. Show the offset sentence and amount when offsetting drivers exist. A full driver list control sums to the net delta. "Lihat perubahan" opens the preview within 300 ms without changing the saved menu. The "14×" card is secondary and smaller than the impact number.
    - Show per-dish cost change with a direction marker. If the explainer fails or the device is offline, keep Engine numbers and show no blocking dialog.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.13_

  - [x] 6.8 Write property test for top drivers
    - **Property 11: Top-2 drivers are the two largest by absolute magnitude**
    - Create `frontend/src/lib/driverSelection.property.test.ts`, `numRuns: 100`.
    - **Validates: Requirements 6.4**

  - [x] 6.9 Apply accessibility and visual rules
    - Visible focus ring and non-empty accessible names on Bulan ini, Rencana, and the Decision_Card. At 390 px or narrower, interactive elements are at least 44×44 px.
    - The black pill holds status text of at most 24 characters on one line, and nothing else. Keep at least half the cards on a screen white. Meet contrast 4.5:1 for body text and 3:1 for large text and component boundaries. Mockup images keep their aspect ratio, and no mockup PNG is loaded as page content.
    - _Requirements: 5.9, 12.6, 12.7, 12.8, 12.9, 12.10, 12.11_

  - [x] 6.10 Write unit tests for layout and navigation
    - Cover the gear icon, tab order, safe-area padding class, 24-character pill limit, and the absence of mockup PNG references in `frontend/src`.
    - _Requirements: 6.11, 7.10, 5.8, 12.6, 12.11_

  - [x] 6.11 Checkpoint - visual direction and layout
    - Ensure all tests pass, ask the user if questions arise. Append a dated entry to `docs/HACKATHON_LOG.md`.

- [x] 7. Copy, names, and sources
  - [x] 7.1 Implement the display-name fallback
    - Create `frontend/src/lib/displayName.ts` with `displayNameOrFallback(item, lang)`: separators to spaces, words capitalized, one dev-only console message naming the item and language.
    - Use it wherever `nameOf` is used, so no Internal_Key, slot number, or snapshot hash appears in main flows.
    - _Requirements: 7.1, 7.11_

  - [x] 7.2 Write property test for the display-name fallback
    - **Property 12: Missing Display_Name falls back to a deterministic, readable name**
    - Create `frontend/src/lib/displayName.property.test.ts`, `numRuns: 100`.
    - **Validates: Requirements 7.11**

  - [x] 7.3 Audit Indonesian copy
    - Use "kamu" everywhere, including onboarding. Remove "Anda", "Bapak/Ibu", "boros", "irit", and "hemat" (and inflected forms), except "Potensi hemat" in the two approved keys through a scoped allow-list in `banned.ts`.
    - Title the Dompet screen "Uang". Label the child portion as a cost assumption without "nutrition", "gizi", "healthy", or "sehat". Update `copy.test.ts`.
    - _Requirements: 7.2, 7.6, 7.7, 7.8, 7.9_

  - [x] 7.4 Fix Telur Balado and wire names
    - Set `telur_balado.name_en` to "Telur Balado — eggs in chili sauce" in `data/seed/recipes.json`. Regenerate the demo bundle afterwards with `uv run --project backend python scripts/make_demo_bundle.py`.
    - _Requirements: 7.4, 14.1_

  - [x] 7.5 Write tests for language switching
    - Switching language translates the current screen within 300 ms, stays on the same screen, and keeps unsaved input.
    - _Requirements: 7.5_

  - [x] 7.6 Show source scope separately from the profile province
    - Show Source_Scope (national or province, month and year) as its own label on every screen with a price, including Pasar and onboarding. For national averages show the fallback statement and never "di provinsimu".
    - Show "Harga per kg" and "Dampak ke biaya menu bulan ini" as separate values on Pasar.
    - _Requirements: 8.1, 8.2, 8.3, 8.9_

  - [x] 7.7 Add the Audit view and badges
    - Show the snapshot hash only in the Audit_View. Show exactly one badge per price: official, estimate, or yours.
    - _Requirements: 8.4, 8.5_

  - [x] 7.8 Validate and recompute price overrides
    - Reject a missing unit, a unit outside g, ml, pcs, or a non-positive whole-rupiah price, with a field error, and keep the saved price.
    - A saved override shows ingredient, unit, original badge, original period, and a reset action. Save and reset recompute through the Engine. If recompute fails keep the previous values, show an error, and offer retry.
    - _Requirements: 8.6, 8.7, 8.8, 8.11_

  - [x] 7.9 Add meal label helpers
    - Create `frontend/src/lib/minggu.ts` with `formatMealLabel(date, mealTime, lang)` (format "Sen 2 Nov · makan siang") and `isChanged(activeRecipeId, baselineRecipeId)`.
    - _Requirements: 9.1, 9.5, 9.6_

  - [x] 7.10 Write property test for meal labels
    - **Property 13: Meal label formatting is deterministic across the whole plan month**
    - Create `frontend/src/lib/minggu.labels.property.test.ts`, `numRuns: 100`.
    - **Validates: Requirements 9.1, 9.3**

  - [x] 7.11 Write property test for the "diubah" marker
    - **Property 14: The "diubah" marker is shown iff the active dish differs from baseline**
    - Create `frontend/src/lib/minggu.changed.property.test.ts`, `numRuns: 100`.
    - **Validates: Requirements 9.5, 9.6**

  - [x] 7.12 Update the Minggu menu list
    - List every calendar date of the plan month, with date and meal time labels, never "Hari N" or a slot number. Show the active dish name and "diubah" only when it differs from baseline.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_

  - [x] 7.13 Implement honest states
    - Loading shows an indicator and no placeholder money such as "Rp 0". Failure or a 10-second timeout shows an error and retry, no stale value as current, and keeps inputs.
    - Offline with a cache shows the value with its period or last update date and an offline indicator. Offline without a cache shows a connection message within 1 second and no money value. Keep the manifest valid.
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.9_

  - [x] 7.14 Fix the Tunda screen
    - Empty state explains the 7-day cooling-off benefit and does not add the fictional example as an item. Show "not available" when income is missing or 0, and the wait end date (creation date plus 7 days) per item.
    - _Requirements: 13.6, 13.7, 13.8_

  - [x] 7.15 Checkpoint - copy and sources
    - Ensure all tests pass, ask the user if questions arise. Append a dated entry to `docs/HACKATHON_LOG.md`.

- [x] 8. Landing site
  - [x] 8.1 Build the hero
    - Headline "Downgrade the bill, not your life.", the required subheadline, "Try the demo family", and "See how it works", visible without scrolling at 1440×900. All text in English, including badges and names.
    - _Requirements: 10.1, 10.2, 7.3_

  - [x] 8.2 Build the four bento cards from the demo bundle
    - Exactly four cards in order: monthly impact, why it changed, one change to consider (labelled "potential monthly savings"), ready for the week. Values come only from the Demo_Bundle, formatted by the frontend without recomputation.
    - If the bundle fails to load show figure-free placeholders and an unavailable message while the headline and buttons stay visible.
    - _Requirements: 10.9, 10.10, 10.11_

  - [x] 8.3 Add the trust strip, steps, and roadmap
    - Trust strip with exactly the three required statements, the "Understand → Choose → Shop" line, and the roadmap below the hero, cards, and strip with a smaller heading than the hero.
    - No traction, user count, result, or rubric claims.
    - _Requirements: 10.12, 10.13, 10.14, 10.15_

  - [x] 8.4 Add the conditional privacy line
    - Show "No bank login. Your household data stays on your device." only when a constant `PRIVACY_CLAIM_VERIFIED` is true. Default it to false. Add a test that scans `frontend/src` for network calls that send household data, and record the result in `docs/HACKATHON_LOG.md`.
    - Set the constant to true only if the scan finds none.
    - _Requirements: 10.5, 10.6_

  - [x] 8.5 Make the landing responsive
    - At 1024 px or more the hero is on the left and the four cards on the right. Below 1024 px one stacked column, with no horizontal scroll from 360 to 1023 px, and none at 390×844 and 1440×900.
    - _Requirements: 10.7, 10.8, 5.10_

  - [x] 8.6 Wire "Try the demo family"
    - Opens the app with the demo household in the Demo_Slot, with no account or form input and without touching a Personal_Profile.
    - "See how it works" scrolls to or reveals the three-step line within 1000 ms.
    - _Requirements: 10.3, 10.4, 11.1_

  - [x] 8.7 Checkpoint - landing
    - Ensure all tests pass, ask the user if questions arise. Append a dated entry to `docs/HACKATHON_LOG.md`.

- [x] 9. Playwright end-to-end
  - [x] 9.1 Configure Playwright
    - Create or update `frontend/playwright.config.ts` and the `test:e2e` script. Viewport 390×844 by default. The agent does not start dev servers. Dion starts them manually (`cd frontend && npm run dev`, and the backend with `uv run fastapi dev app/main.py` in `backend`).
    - _Requirements: 15.1, 15.2_

  - [x] 9.2 Write the smoke flow
    - Create `frontend/e2e/smoke.spec.ts`: landing, "Try the demo family", Bulan ini, "Lihat perubahan", record the baseline total, "Terima perubahan", Minggu Belanja shows at least one tempe line with its family quantity, "Batalkan", then 0 tempe lines and the total equals the baseline. Each step fails after 10 seconds.
    - Run only against the Demo_Slot. Assert the demo badge and that no personal storage key is created or changed.
    - _Requirements: 15.1, 15.2, 3.10, 9.8, 9.9_

  - [x] 9.3 Write viewport overflow checks
    - Check no horizontal scroll at 360×800, 390×844, 768×1024, and 1440×900 on every route and on the landing, and that large amounts are not clipped.
    - _Requirements: 5.3, 5.4, 5.10_

  - [x] 9.4 Checkpoint - end-to-end
    - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Final verification and log
  - [x] 10.1 Run the backend suite
    - Run `python scripts/hooks/engine_guard.py` as the whole command, then read `test_output.txt`. Record the result. Show the minimal falsifying example of any failed Hypothesis test before fixing.
    - _Requirements: 15.3, 15.5, 15.6, 14.7_

  - [x] 10.2 Run the Python lint and format checks
    - Run `uv run ruff check .` in `backend` as one command, then `uv run ruff format --check .` as a second command.
    - _Requirements: 15.3, 15.5_

  - [x] 10.3 Run the frontend lint and unit tests
    - Run `npm.cmd run lint` in `frontend`, then `npx.cmd vitest run` as separate commands.
    - _Requirements: 15.3, 15.5_

  - [x] 10.4 Run the frontend build and demo build
    - Run `npm.cmd run build` in `frontend`, then `npm.cmd run build:demo` as separate commands. Confirm the manifest is still valid.
    - _Requirements: 15.3, 13.9, 14.1_

  - [x] 10.5 Run the Playwright smoke test
    - Ask Dion to start the backend and frontend servers. Then run `npx.cmd playwright test` in `frontend`. If the servers are not running, do not report it as passed; record the exact command and the reason it was not run.
    - _Requirements: 15.1, 15.3, 15.4, 15.5_

  - [x] 10.6 Append the final HACKATHON_LOG entry
    - Append one entry dated YYYY-MM-DD to `docs/HACKATHON_LOG.md`: what was built, spec polish-v2 and task references, the full command list with pass or fail, and C01 to C10 each as fixed, not reproduced, or deferred.
    - List areas not tested, including at least PWA install, offline reconnect, and hosting deep links.
    - _Requirements: 15.4, 15.7, 15.8_

  - [x] 10.7 Confirm the branch and write the final summary
    - Run `git branch --show-current` and `git status --short` as separate commands to confirm the work is on a `feat/...` branch. Do not run `git push`. Never push to `main`.
    - The final summary lists each suite and build with its result, and the areas not tested.
    - _Requirements: 15.8, 15.9_

## Notes

- State "Executing spec task polish-v2 <id>" before editing for each task.
- Shell: one command per call, no `&&` chaining, no `cd` (use the working-directory option). Use `npm.cmd` and `npx.cmd`.
- Backend tests: run `python scripts/hooks/engine_guard.py` (or with a path relative to `backend/` for one file), then read `test_output.txt`. Do not rely on terminal echo.
- Do not start dev servers from the agent. Tell Dion the command.
- Never run `git push`. Never push to `main`. Work on a feature branch.
- Fixtures are fictional. Do not use real profile values (income, installments, location).
- Tasks marked `*` are optional. The red tests (1.1 to 1.3) and every property test (Properties 1 to 15) are required.
- Property tests carry the tag comment `Feature: polish-v2, Property N: <text>`.
- Append a dated entry to `docs/HACKATHON_LOG.md` after each meaningful change.
- Checkpoints are not scheduled in the dependency graph.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["1.4"] },
    { "id": 2, "tasks": ["2.1", "2.4", "2.6"] },
    { "id": 3, "tasks": ["2.2", "2.5", "2.7", "2.8"] },
    { "id": 4, "tasks": ["2.3", "2.9"] },
    { "id": 5, "tasks": ["2.10"] },
    { "id": 6, "tasks": ["3.1"] },
    { "id": 7, "tasks": ["3.2"] },
    { "id": 8, "tasks": ["3.3", "3.4"] },
    { "id": 9, "tasks": ["4.1"] },
    { "id": 10, "tasks": ["4.2", "4.3", "4.4", "4.5", "4.6"] },
    { "id": 11, "tasks": ["4.7", "4.8", "4.9", "4.10"] },
    { "id": 12, "tasks": ["4.11"] },
    { "id": 13, "tasks": ["5.1"] },
    { "id": 14, "tasks": ["5.2"] },
    { "id": 15, "tasks": ["5.3", "5.4", "5.5"] },
    { "id": 16, "tasks": ["5.6"] },
    { "id": 17, "tasks": ["6.1"] },
    { "id": 18, "tasks": ["6.2", "6.3"] },
    { "id": 19, "tasks": ["6.4", "6.7"] },
    { "id": 20, "tasks": ["6.5", "6.6", "6.8"] },
    { "id": 21, "tasks": ["6.9", "6.10"] },
    { "id": 22, "tasks": ["7.1", "7.9"] },
    { "id": 23, "tasks": ["7.2", "7.3", "7.10", "7.11"] },
    { "id": 24, "tasks": ["7.4", "7.6"] },
    { "id": 25, "tasks": ["7.12"] },
    { "id": 26, "tasks": ["7.7"] },
    { "id": 27, "tasks": ["7.8"] },
    { "id": 28, "tasks": ["7.5", "7.13"] },
    { "id": 29, "tasks": ["7.14"] },
    { "id": 30, "tasks": ["8.1", "8.2", "8.3"] },
    { "id": 31, "tasks": ["8.4", "8.6"] },
    { "id": 32, "tasks": ["8.5"] },
    { "id": 33, "tasks": ["9.1"] },
    { "id": 34, "tasks": ["9.2"] },
    { "id": 35, "tasks": ["9.3"] },
    { "id": 36, "tasks": ["10.1"] },
    { "id": 37, "tasks": ["10.2"] },
    { "id": 38, "tasks": ["10.3"] },
    { "id": 39, "tasks": ["10.4"] },
    { "id": 40, "tasks": ["10.5"] },
    { "id": 41, "tasks": ["10.6"] },
    { "id": 42, "tasks": ["10.7"] }
  ]
}
```
