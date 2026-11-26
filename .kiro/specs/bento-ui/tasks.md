# Implementation Plan: bento-ui

## Overview

Work runs in the order required by Requirement 19: engine fix first (shopping list applies accepted swaps), then demo bundle regeneration, then design tokens and shared components, then landing page and routing, then app screens, then the Playwright smoke test, then a final green run and log entry.

Backend tests run only through `python scripts/hooks/engine_guard.py` (one command, output in `test_output.txt`; fast mode: `python scripts/hooks/engine_guard.py tests/property/test_x.py`). Frontend commands use `npm.cmd` and `npx.cmd`, one command per call, with the working-directory option instead of `cd`. The agent does not start dev servers. When a property test fails, show the minimal falsifying example before fixing. Spec reference for every task: `.kiro/specs/bento-ui/`.

## Tasks

- [x] 1. Engine fix: shopping list applies accepted swaps
  - [x] 1.1 Add `swap_rule_id` to `SlotAssignment` and `total_savings` to `MonthPlan`
    - In `backend/app/engine/planner.py` add `swap_rule_id: str | None = None` to `SlotAssignment`
    - Set it when a swap is applied to a slot; leave it `None` when a replace is applied
    - Add `total_savings` to `MonthPlan` as `sum(change.savings)`; totals and `AppliedChange` stay unchanged
    - Keep existing constructors and tests working through the default value
    - _Requirements: 1.1, 1.3, 14.2_

  - [x] 1.2 Extend `shopping_list` with swap parameters
    - In `backend/app/engine/shopping.py` add keyword-only `swap_rules` and `accepted_swap_ids` (`None` applies every swap the planner made)
    - Scale per recipe line with `div_round_half_up(qty * ratio_permille, 1000)`, same expression as `swaps.evaluate`
    - Raise `EngineValidationError` naming a missing rule id or a `to_commodity` absent from the catalogue
    - Keep one rounding per commodity, sorted lines, `total = sum(lines)`, integer arithmetic, and no framework imports
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9_

  - [x] 1.3 Add `accepted_swaps` to the API and extend the missing-price check
    - Add `accepted_swaps` (optional, pattern `^swap:[a-z0-9_-]{1,60}:[a-z0-9_-]{1,60}$`, max 50) to `ShoppingRequest` in `backend/app/api/schemas.py`
    - In `plan_shopping_list` in `backend/app/api/routes.py` pass `swap_rules` and `accepted_swap_ids`; omitted means all, `[]` means none
    - Include `to_commodity` ids of applied swaps in the `needed` set of the missing-price check for this route
    - Expose `total_savings` in the plan response schema and in `backend/app/engine/serialize.py`
    - _Requirements: 1.1, 1.9, 9.6, 10.4, 14.2_

  - [x] 1.4 Write property test for the swapped-recipe quantity model
    - **Property 1: Shopping quantities follow the swapped-recipe model**
    - File `backend/tests/property/test_shopping_property.py`, `max_examples=100`, tag `# Feature: bento-ui, Property 1`
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.5, 2.3**

  - [x] 1.5 Write property test for total and line rounding
    - **Property 2: Total equals the sum of once-rounded lines**
    - **Property 3: Output is deterministic, sorted and independent of slot order**
    - Same file as 1.4, `max_examples=100`
    - **Validates: Requirements 1.6, 1.8**

  - [x] 1.6 Write property test for unknown swap target
    - **Property 4: Unknown swap target commodity is rejected by name**
    - Same file as 1.4
    - **Validates: Requirements 1.9**

  - [x] 1.7 Write property test for plan and shopping reconciliation
    - **Property 5: Week shopping total reconciles with plan slot costs within tolerance**
    - New file `backend/tests/property/test_shopping_plan_property.py`, `max_examples=200`, budgets below baseline to force swaps and replaces
    - Tolerance is `sum((n_c + s_c * days_in_week + 1) // 2)` with `n_c` counted from the slots
    - **Validates: Requirements 2.2, 2.4**

  - [x] 1.8 Write property test for accepted-swap gating
    - **Property 6: Only accepted swaps change the list**
    - Same file as 1.4; also covers the empty set equal to the baseline recipes
    - **Validates: Requirements 1.4, 9.6, 10.4**

  - [x] 1.9 Write unit tests for shopping, route and engine purity
    - `backend/tests/unit/test_shopping.py`: the `ayam_goreng_bumbu_kuning` ayam to tempe example on the seed catalogue (tempe scaled by `ratio_permille`, no ayam for those slots) and backward compatibility without the new arguments
    - Route test for `accepted_swaps` omitted, `[]`, the plan's swap id, a malformed id (422), and a missing price on a swap `to_commodity` (409)
    - Test `total_savings == baseline_total - total` on the demo plan
    - AST scan of `backend/app/engine/` for no `float` and no `fastapi`, `sqlmodel` or `httpx` imports
    - _Requirements: 1.4, 1.7, 2.4, 14.2_

- [x] 2. Checkpoint - Engine green
  - Run `python scripts/hooks/engine_guard.py`, read `test_output.txt`, and make sure all tests pass. Ask the user if questions arise.

- [x] 3. Regenerate the demo bundle and align the API client
  - [x] 3.1 Update `scripts/make_demo_bundle.py`
    - For each week emit shopping-list requests with `accepted_swaps: []` and with every swap action id of the plan, in addition to the existing request
    - Document in the script header that more swaps in the plan require single-swap variants
    - _Requirements: 2.5, 19.2_

  - [x] 3.2 Regenerate the demo bundle
    - Run `python scripts/make_demo_bundle.py` and commit the regenerated files under `frontend/public/demo-bundle/`
    - Check that the accepted-swap shopping responses contain tempe and no ayam for the swapped slots
    - _Requirements: 2.5, 19.2_

  - [x] 3.3 Update the typed API client and schemas
    - In `frontend/src/lib/api.ts` and `schemas.ts` add `accepted_swaps` to `postShoppingList` (always the sorted list from the swaps store) and `total_savings` to the plan schema
    - Keep `lib/canonical.ts` body canonicalization consistent with the generator
    - _Requirements: 10.3, 10.4, 14.2, 19.2_

- [x] 4. Checkpoint - Engine and bundle green
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Design tokens, formatters and shared components
  - [x] 5.1 Add design tokens and the self-hosted font
    - Add `@fontsource/plus-jakarta-sans` (weights 400 to 800, woff2, bundled by Vite) in `frontend/package.json`; install with `npm.cmd install` in `frontend`
    - In `frontend/src/index.css` define the `@theme` tokens from the design, heading letter-spacing `-0.04em`, brand gradient and gloss
    - Keep existing utility names (`text-up`, `text-down`, `border-line`, `bg-card`, `text-ink-soft`) as aliases
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10_

  - [x] 5.2 Add the number formatters
    - In `frontend/src/lib/format.ts` add `formatBpsWhole` (half-up on magnitude, `<1%` below 50 bps, `0%` for zero)
    - In `frontend/src/lib/input.ts` add `parseDigits` (`/^\d+$/` and safe integer, else `null`)
    - Integer operations only
    - _Requirements: 5.7, 5.8, 13.3, 13.7, 17.1_

  - [x] 5.3 Add pure helpers and state transitions
    - `frontend/src/lib/plan.ts`: `groupSlotsByDay`, `partitionMovers`, `acceptedActionIds`
    - `frontend/src/state/swaps.ts`: `swapActionId`, `acceptSwap`, `undoAccept`
    - `frontend/src/state/profile.ts`: `setOverride`, `resetOverride`
    - _Requirements: 9.3, 9.4, 9.6, 10.2, 12.1, 13.4, 13.5, 13.6_

  - [x] 5.4 Build the bento layout components
    - `frontend/src/components/bento/BentoGrid.tsx`, `Tile.tsx` (white, colored, brand; optional `to` link), `Island.tsx`, `TabBar.tsx`
    - 2 columns below 760px and 4 from 760px; 44px minimum touch targets
    - _Requirements: 4.11, 5.1, 5.2, 5.3, 5.4_

  - [x] 5.5 Build Badge and DeltaText
    - Update `frontend/src/components/SourceBadge.tsx` into the Badge (Official, Reference, Yours with label "Punyamu")
    - Add `DeltaText` to `frontend/src/components/money.tsx` rendering arrow, explicit sign and value; zero renders `â€“`
    - _Requirements: 5.5, 5.6, 5.8, 13.5, 17.2_

  - [x] 5.6 Write property test for whole-percent formatting
    - **Property 7: Whole-percent display rounds half-up on the magnitude**
    - Add `fast-check` as a dev dependency; `frontend/src/lib/format.test.ts`, `numRuns: 100`, tag `// Feature: bento-ui, Property 7`
    - **Validates: Requirements 5.7, 18.1**

  - [x] 5.7 Write property test for exact bps round trip
    - **Property 9: Exact bps formatting round-trips**
    - Same file as 5.6, both `id` and `en`
    - **Validates: Requirements 5.8**

  - [x] 5.8 Write property test for rupiah round trip
    - **Property 10: Rupiah formatting round-trips**
    - Same file as 5.6
    - **Validates: Requirements 17.1**

  - [x] 5.9 Write property test for digit-only input
    - **Property 14: Price input accepts exactly digit-only safe integers**
    - `frontend/src/lib/input.test.ts`
    - **Validates: Requirements 13.3, 13.7, 18.2**

  - [x] 5.10 Write property test for accept then undo
    - **Property 11: Accept then undo restores the swap state**
    - `frontend/src/state/swaps.test.ts`
    - **Validates: Requirements 9.3, 9.4**

  - [x] 5.11 Write property test for override save and reset
    - **Property 15: Override save then reset restores the original overrides**
    - `frontend/src/state/profile.test.ts`
    - **Validates: Requirements 13.4, 13.5, 13.6**

  - [x] 5.12 Write property test for menu grouping
    - **Property 12: Menu grouping partitions the week's slots by day**
    - `frontend/src/lib/plan.test.ts`
    - **Validates: Requirements 10.2**

  - [x] 5.13 Write property test for mover partition
    - **Property 13: Movers are partitioned by cost direction**
    - Same file as 5.12
    - **Validates: Requirements 12.1**

  - [x] 5.14 Write property test for DeltaText
    - **Property 8: Direction rendering always carries an arrow and a sign**
    - `frontend/src/components/money.test.tsx`
    - **Validates: Requirements 5.6**

  - [x] 5.15 Write example tests for tokens and shared components
    - `frontend/src/components/bento/bento.test.tsx`: each Tile variant, Island dot, TabBar active state, each Badge source
    - Token test: `index.css` holds the required tokens; every colored tile has at least 4.5:1 contrast with white text (small WCAG helper)
    - _Requirements: 4.1, 4.3, 4.4, 4.5, 4.8, 4.9, 5.1, 5.2, 5.3, 5.4, 5.5_

- [x] 6. Landing page and routing
  - [x] 6.1 Split routing and add the manifest
    - In `frontend/src/App.tsx` and `app/Shell.tsx` serve the Landing at `/` and the PWA under `/app/*` (Mulai, Bulan ini, Rencana, Minggu, Hidangan, Pasar, Dompet, Tunda, Pengaturan), with `RequireProfile` redirecting to `/app/mulai`
    - Unrealized screens route to the existing `Placeholder` for now; unknown routes under `/app` fall back to Bulan ini, other unknown routes to the Landing
    - Add `frontend/public/manifest.webmanifest` (`start_url: "/app"`, `scope: "/"`, original icons) and the link in `frontend/index.html`
    - Landing sets `document.documentElement.lang = "en"`; the PWA keeps the language toggle defaulting to `id`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

  - [x] 6.2 Build the landing page
    - `frontend/src/landing/Landing.tsx` and section files: header (wordmark, nav, "Open the app" to `/app`), the 4/2 column BentoGrid with all nine tiles, "Why families keep Cukup" (six points), micro-app grid (4 black live tiles, 7 white coming-next tiles), "How it works" (four steps), "Try the demo family" call to action, footer with data sources and "Demo household is fictional"
    - Every displayed value is read from the demo bundle
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_

  - [x] 6.3 Write routing and landing tests
    - `/` renders the Landing in English, `/app` renders the Shell, "Open the app" links to `/app`, manifest `start_url` is `/app`
    - Landing shows all tiles, six points, eleven micro-app tiles and the footer statement
    - _Requirements: 3.1, 3.2, 3.5, 6.1, 6.3, 7.1, 7.3, 7.4, 7.7_

- [x] 7. App screens
  - [x] 7.1 Add i18n copy for the new screens
    - Add all new Bahasa Indonesia and English strings (including "Sisa uang bebas", "Terima", "Tolak", "Batalkan", "Punyamu", "Harga di pasarku beda?", "Ubah harga", "Menambah biaya", "Mengurangi biaya") to `frontend/src/i18n/id.json` and `en.json`
    - Change templates for the purple tile name dishes and commodities by id; no engine numbers in templates
    - Avoid the words "boros", "irit" and "hemat"
    - _Requirements: 8.3, 9.2, 12.1, 12.2, 13.5, 14.1, 17.3_

  - [x] 7.2 Wire the floating TabBar into the Shell
    - Four tabs (Dapur, Pasar, Uang, Tunda) with `/app` base paths and the active tab shown in white
    - _Requirements: 16.1, 16.2_

  - [x] 7.3 Build the Harga di pasarku sheet
    - `frontend/src/components/HargaSheet.tsx`: official price with Badge, `inputMode="numeric"` input, `parseDigits` validation with an `aria-live` error and disabled Save, Save through `setOverride`, reset through `resetOverride`
    - Queries re-run with `user_overrides` from the profile
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7_

  - [x] 7.4 Rebuild Bulan ini as a bento screen
    - `frontend/src/microapps/dapur/BulanIni.tsx`: top Island with `total_impact`, brand tile with top 2 movers, purple tile with first plan change and savings linking to Rencana, "14Ã—" tile linking to Minggu, most-increased dish tile linking to Detail, teal envelope tile with `over_by` or `remaining`
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 17.1_

  - [x] 7.5 Build the Rencana screen
    - `frontend/src/microapps/dapur/Rencana.tsx`: total, progress bar, envelope marker, suggestion card with Terima, Tolak and Batalkan following the Suggested, Accepted, Declined state machine
    - Totals come from `baseline_total` and `total`; nothing is recomputed
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_

  - [x] 7.6 Build the Minggu ini screen
    - `frontend/src/microapps/dapur/Minggu.tsx`: Menu and Belanja segmented control, week selector 1 to 4, menu grouped by day with `groupSlotsByDay`, Belanja from `postShoppingList` with the accepted swap ids in the query key, Badge per line and the list total
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 17.2_

  - [x] 7.7 Build the Detail hidangan screen
    - `frontend/src/microapps/dapur/DetailHidangan.tsx`: before and after price with arrow, rupiah and percent change, exact bps, driver bars, Badges, template explanation, swap link, and "Harga di pasarku beda?" opening the Harga sheet
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5_

  - [x] 7.8 Build the Pasar screen
    - `frontend/src/microapps/radar/Pasar.tsx`: sections "Menambah biaya" and "Mengurangi biaya" using `partitionMovers`, an "Ubah harga" button per row opening the Harga sheet for that commodity
    - _Requirements: 12.1, 12.2, 12.3_

  - [x] 7.9 Build the Dompet screen
    - `frontend/src/microapps/dompet/Dompet.tsx`: "Sisa uang bebas" label, hero from the engine `total_savings`, breakdown list from the per-change `savings`, no UI subtraction
    - _Requirements: 14.1, 14.2, 14.3_

  - [x] 7.10 Restyle the Tunda Dulu screen
    - `frontend/src/microapps/tunda/Tunda.tsx` with BentoGrid, Tile, Island and tokens; behavior unchanged
    - _Requirements: 15.1, 15.2_

  - [x] 7.11 Write Harga sheet tests
    - `frontend/src/components/HargaSheet.test.tsx`: digits accepted, non-digits rejected with an error and no stored value, save re-queries with `user_overrides`, Badge shows "Punyamu", reset restores the official badge
    - _Requirements: 13.3, 13.4, 13.5, 13.6, 18.2_

  - [x] 7.12 Wire the real screens into the routes
    - Replace the `Placeholder` routes in `frontend/src/App.tsx` with the screens from 7.4 to 7.10
    - _Requirements: 3.2, 16.2_

  - [x] 7.13 Write screen render and flow tests
    - Render each screen with the fixtures in `frontend/src/test/bundle.ts`; Rencana Terima, Tolak and Batalkan flow; Minggu Belanja shows tempe and no ayam after Terima
    - _Requirements: 8.1, 9.3, 9.4, 9.5, 10.4, 11.1, 12.1, 14.2_

  - [x] 7.14 Extend the copy lint
    - Extend `frontend/src/i18n/copy.test.ts` so the new copy never contains "boros", "irit" or "hemat" and uses "Sisa uang bebas"
    - _Requirements: 14.1, 17.3_

- [x] 8. Checkpoint - Frontend green
  - Run `npm.cmd test` and `npm.cmd run lint` in `frontend`, one per call. Ensure all tests pass, ask the user if questions arise.

- [x] 9. Playwright smoke test
  - [x] 9.1 Add Playwright and the smoke journey
    - Add `@playwright/test`, `frontend/playwright.config.ts` using the demo build (no backend) and an `e2e` script in `frontend/package.json`
    - `frontend/e2e/smoke.spec.ts`: open `/`, click "Open the app", see Bulan ini, open Rencana, click "Terima", open Minggu, switch to Belanja, see tempe listed
    - _Requirements: 20.2_

  - [x] 9.2 Add the touch-target check
    - `frontend/e2e/touch-targets.spec.ts`: bounding boxes of buttons, links and tabs are at least 44px by 44px
    - _Requirements: 4.11_

- [x] 10. Final verification and log
  - [x] 10.1 Run the full suite and fix failures
    - One command per call: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run build:demo`, `npm.cmd test`, `npm.cmd run e2e` (in `frontend`), and `python scripts/hooks/engine_guard.py` from the project root
    - Fix any failure and rerun until every command passes; Kartu stays out of scope
    - _Requirements: 18.3, 18.4, 20.1, 20.2, 20.3_

  - [x] 10.2 Append the final entry to `docs/HACKATHON_LOG.md`
    - Dated entry (YYYY-MM-DD) naming spec `bento-ui`: engine shopping fix, demo bundle regeneration, tokens and components, landing and routing, new screens, Playwright smoke
    - _Requirements: 20.1_

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP.
- Each task references specific requirements for traceability.
- Properties 1 to 6 are backend Hypothesis tests; Properties 7 to 15 are frontend fast-check tests.
- Tasks 1 and 3 must finish before any task of group 5 or later (Requirement 19).
- Money math stays in `backend/app/engine/`; the frontend only formats integers it receives.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4", "1.7", "1.9", "3.1", "3.3"] },
    { "id": 4, "tasks": ["1.5", "3.2"] },
    { "id": 5, "tasks": ["1.6", "5.1", "5.2", "5.3"] },
    { "id": 6, "tasks": ["1.8", "5.4", "5.5", "5.6", "5.9", "5.10", "5.11", "5.12", "6.1", "7.1"] },
    { "id": 7, "tasks": ["5.7", "5.13", "5.14", "5.15", "6.2", "7.2", "7.3"] },
    { "id": 8, "tasks": ["5.8", "6.3", "7.4", "7.5", "7.6", "7.7", "7.8", "7.9", "7.10", "7.11"] },
    { "id": 9, "tasks": ["7.12", "7.13", "7.14"] },
    { "id": 10, "tasks": ["9.1"] },
    { "id": 11, "tasks": ["9.2"] },
    { "id": 12, "tasks": ["10.1"] },
    { "id": 13, "tasks": ["10.2"] }
  ]
}
```
