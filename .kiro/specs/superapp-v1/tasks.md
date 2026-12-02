# Implementation Plan: superapp-v1

## Overview

This plan implements the super-app shell and its modules in the priority order of `docs/spec-prompts/superapp-v1.md`: 1 Beranda, 2 Dapur, 3 Detail menu, 4 Daftar kebutuhan, 5 Tunda, 6 Belanja (closed), 7 Barangku / Jual & Berbagi, then states and quality, Playwright, and the final report. Python (Engine, API, Hypothesis) and TypeScript (React, Vitest, fast-check, Playwright) are used, as stated in the design.

Rules for every sub-task:
- State "Executing spec task superapp-v1 <id>" before editing.
- Money comes only from the Engine. The frontend formats integers it receives.
- Run commands one per call. Use `npm.cmd` and `npx.cmd`. Backend tests: `python scripts/hooks/engine_guard.py [tests/...]`, then read `test_output.txt`. Do not run git commands.
- When a property test fails, show the minimal falsifying example before fixing.
- Fictional data only. Anything without backend support is labelled "Contoh", "Segera" or "Estimasi belum lengkap".
- Append a dated entry to `docs/HACKATHON_LOG.md` after each top-level group.

Checkpoints are the last sub-task of a group and are not scheduled in the dependency graph.

## Tasks

- [x] 1. Beranda (`/app`)
  - [x] 1.1 Define design tokens, icon set and Placeholder_Art
    - Add the cream, deep green, sage, peach/yellow tokens, 20 to 24 px radii and Plus Jakarta Sans in the existing token file.
    - Create one stroke icon set component covering all module and nav icons (including Dapur, Belanja, Stok Rumah, Barangku, Jual & Berbagi, Uang, Tagihan, Tunda, Beranda, Daftar, Profil).
    - Create `DishImage` that tries `/dishes/<recipe_id>.webp` and falls back to Placeholder_Art (tinted circle plus icon) on a missing file or a load error. Add a test for the fallback.
    - Do not copy or embed `04_superapp_home.png`.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

  - [x] 1.2 Build the Module_Registry and the module grid
    - Create `frontend/src/app/modules.ts` with the eight modules in the specified order and statuses (Dapur, Uang, Tunda `available`; Belanja, Stok Rumah, Tagihan, Barangku, Jual & Berbagi `soon` for now).
    - Create the grid (4 columns by 2 rows from 360 px), tiles with the "Segera" badge, accessible names with status, and a `SoonSheet` explainer for `soon` modules. Belanja tile navigates to `/app/belanja`.
    - Add i18n keys in `id.json` and `en.json` for labels and sheet texts.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9_

  - [x] 1.3 Write property test for module registry integrity
    - **Property 14: Module registry integrity**
    - Create `frontend/src/app/modules.property.test.ts`. Check order, unique ids, that every `soon` module has a sheet key or the Belanja route, and that every `available` route resolves in `AppRoutes`.
    - **Validates: Requirements 2.1, 2.3, 2.5, 2.6, 2.9**

  - [x] 1.4 Build the Beranda screen with header, greeting and hero
    - Create `frontend/src/app/Beranda.tsx` and the `ClockContext`. Header: logo, household name ("Keluarga Demo" in the demo slot, generic greeting when no name), Profil shortcut to `/app/pengaturan`.
    - Create the pure `greeting(hour)` helper with the bands in the design (4–10 pagi, 11–14 siang, 15–17 sore, 18–3 malam). Show "Apa yang ingin kamu atur hari ini?".
    - One compact hero card (at most 160 px tall at 390 px) with the single action "Buka Dapur" to `/app/dapur`, and the tag "Contoh fiktif" in the demo slot. No carousel, weather, location or balance.
    - Each section sits in its own error boundary and loading placeholder.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 3.6, 3.7_

  - [x] 1.5 Write property test for greeting bands
    - **Property 13: Greeting bands**
    - Create `frontend/src/app/greeting.property.test.ts`. For every hour 0..23, exactly one band is returned and it matches the table. Add a component test that injects the Clock.
    - **Validates: Requirement 1.5**

  - [x] 1.6 Build "Menu hari ini" and the sell card
    - Show today's planned meals from the active plan (the Saved_Schedule is wired in task 2.9) with dish name, meal slot, portions, the Engine estimate per cook and a "Lihat bahan" link to `/app/hidangan/:id`.
    - Empty state with one action to `/app/dapur`. A meal with a missing price shows "Estimasi belum lengkap", never zero.
    - Add the card that invites the user to sell or give away usable items, linking to `/app/jual` (the target shows the Soon_Sheet content until task 7).
    - A test mocks a failing section and asserts the grid and the other sections stay usable.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

  - [x] 1.7 Build the Bottom_Nav, the centred desktop column and the routes
    - Create `BottomNav` (Beranda, Daftar, Uang, Profil; white; safe-area padding; `aria-current="page"`; Beranda active only on `/app`). Replace the old four-tab bar inside `/app`. Keep the Landing_Site free of it.
    - Update `frontend/src/App.tsx`: index and the `*` fallback render Beranda; add `dapur` (temporarily renders the existing `BulanIni`), `daftar` (temporarily renders the existing Minggu shopping view), `belanja`, `barangku`, `jual`. Keep `rencana`, `minggu`, `pasar`, `dompet`, `tunda`, `hidangan/:recipeId`, `pengaturan` working.
    - Make the dish detail back link lead to `/app/dapur`. Brand link and the Beranda item lead to `/app`.
    - Add the centred ~480 px column for viewports wider than 480 px, safe-area insets, and verify the manifest `start_url` opens `/app` and keeps the stored profile.
    - Update `layoutNavigation.test.tsx` and `shell.test.tsx` for the new navigation.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9_

  - [x] 1.8 Log and checkpoint Beranda
    - Run the frontend tests for the touched files, then `npm.cmd run lint`, one command per call. Append a dated entry to `docs/HACKATHON_LOG.md`.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 2. Dapur (`/app/dapur`) with budget, calendar and schedule costing
  - [x] 2.1 Write the Engine schedule costing (`backend/app/engine/schedule.py`)
    - Add `ScheduleSlotIn`, `SlotCost`, `ScheduleCost`, `cost_schedule`, `schedule_delta` and `remaining_budget` as specified in the design. No I/O, no floats, `div_round_half_up` once per line.
    - Raise `EngineValidationError` for an unknown recipe, portions below 1, an invalid meal, a malformed date, a duplicate `(date, meal)`, or negative budget or spend. Return no partial result.
    - A missing price adds the commodity id to `missing_commodity_ids`, marks the slot incomplete, and contributes no value.
    - Add unit tests in `backend/tests/unit/test_schedule.py` with fictional fixtures (example: one recipe line of 140 g at Rp99.200 per kg, household factor 3000, portions 1 gives a cost of Rp41.664).
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.7, 10.8, 10.10, 10.11_

  - [x] 2.2 Write property tests for schedule costing
    - **Property 1: Schedule total reconciles**
    - **Property 2: Portion scaling is monotone**
    - **Property 3: Determinism and order independence**
    - **Property 4: Missing prices are never zero**
    - **Property 5: Invalid input has no partial result**
    - **Property 6: Remaining budget uses actual spend only**
    - Create `backend/tests/property/test_schedule_property.py`, at least 100 examples each.
    - **Validates: Requirements 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.10, 6.6, 6.7**

  - [x] 2.3 Add the API endpoints for schedule and budget
    - Add `POST /schedule/cost` (with optional `compare_to` returning `delta`), `POST /schedule/needs` (week-by-week `shopping_list`, merged by commodity, optional `owned`, returns `subtracted`) and `POST /budget/remaining` in `backend/app/api/routes.py`, with Pydantic models and limits (portions 1..20, at most 100 slots).
    - Each money response includes `"currency": "IDR"` and `price_snapshot_id`. Routers contain no money arithmetic; call `schedule_delta` and `remaining_budget`.
    - Add API tests for status codes, shapes, validation errors and the absence of arithmetic in routers.
    - _Requirements: 10.9, 12.1, 12.2, 12.3, 6.6_

  - [x] 2.4 Write property test for Needs_List aggregation
    - **Property 7: Needs_List aggregation**
    - Create `backend/tests/property/test_schedule_needs_property.py`. Merged quantity equals the sum of per-slot base quantities, one rounding per line, total equals the sum of lines, no merge across units.
    - **Validates: Requirements 12.2, 12.3**

  - [x] 2.5 Build the schedule store and the pure calendar helpers
    - Create `frontend/src/state/schedule.ts` (slot-aware, keys per the design) with pure reducers `setSlot`, `setPortions`, `removeSlot`, `copyWeek`, `discardDraft`, `saveDraft`. Persist the draft across reloads.
    - Create `frontend/src/lib/week.ts` with `weekOf(date)` on ISO date strings, Monday to Sunday, no time zone drift.
    - Create stores for the Kitchen_Budget and recorded purchases (integer rupiah, non-negative validation).
    - Add typed API client functions and zod schemas for the three new endpoints in `lib/api.ts` and `lib/schemas.ts`.
    - _Requirements: 9.2, 9.5, 9.6, 9.9, 6.4, 6.10, 7.1, 7.4_

  - [x] 2.6 Write property tests for draft isolation and the calendar
    - **Property 8: Draft isolation**
    - **Property 12: Week calendar**
    - Create `frontend/src/state/schedule.property.test.ts` and `frontend/src/lib/week.property.test.ts` with fast-check.
    - **Validates: Requirements 9.4, 9.5, 9.6, 7.1, 7.4**

  - [x] 2.7 Build the Dapur screen: budget, three numbers and calendar
    - Create `frontend/src/microapps/dapur/Dapur.tsx` and wire `/app/dapur`. It opens directly on the budget; with no budget show the "Atur anggaran dapur" card while menus and calendar stay viewable.
    - Show Anggaran, Estimasi rencana (Engine total of the Saved_Schedule), Pengeluaran aktual ("Belum ada catatan" when empty) as three separate labelled cells, and "Sisa anggaran" from `/budget/remaining` only when a budget exists. Show events and portions behind each total. Never multiply a week by four.
    - Add the purchase entry form (date, integer rupiah) with inline errors.
    - Build `WeekCalendar` as a tablist with seven chips (`aria-selected`, `aria-current="date"` for today, arrow-key navigation, 44 px targets) and previous/next week controls that keep the weekday.
    - Move the old Bulan Ini content inside Dapur as the secondary tab "Harga bulan ini", keeping the accept tempe swap flow working. Keep the old `BulanIni` tests passing or move them with the component.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

  - [x] 2.8 Build meal slot cards and the draft editor
    - Create `SlotCard` (dish name, portions, Engine estimate per cook, "Lihat bahan" to `/app/hidangan/:id`, "Ganti menu"; empty slot shows "Pilih menu"). A missing price shows "Estimasi belum lengkap".
    - Create the dish picker sheet, the portions control and "Salin minggu lalu". All edits go to the Draft_Schedule.
    - Create `DraftBar`: while the draft differs from the Saved_Schedule, request `/schedule/cost` with `compare_to` and show draft total, saved total, the Engine difference and missing prices. "Simpan jadwal" appears only when impact is known; "Buang draft" restores the saved view. On error show retry and keep the draft. With an Incomplete_Estimate show the dish names and still allow saving.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9_

  - [x] 2.9 Wire Beranda and Rencana summaries to the Saved_Schedule and regenerate the demo bundle
    - Make "Menu hari ini" read the Saved_Schedule when it exists, with the active plan as fallback.
    - Create a fictional demo Saved_Schedule (7 days, fixed meals, portions) in the demo household data and load it in the Demo_Slot.
    - Extend `scripts/make_demo_bundle.py` with `/schedule/cost` and `/schedule/needs` for the demo schedule, `/budget/remaining` for the demo budget with no spend, and `/schedule/cost` for each demo dish as one slot at 1 portion. Run it, one command per call: `uv run --project backend python scripts/make_demo_bundle.py`.
    - In demo mode, an unbundled draft request shows the `OfflineMiss` message and keeps "Simpan jadwal" unavailable.
    - Extend the byte-compare test for the bundle.
    - _Requirements: 3.1, 19.3, 19.4, 9.7_

  - [x] 2.10 Run the full backend suite and checkpoint Dapur
    - Run `python scripts/hooks/engine_guard.py`, read `test_output.txt`, confirm exit code 0 and engine coverage at or above 95 percent.
    - Run the frontend tests for the touched files and `npm.cmd run lint`. Append a dated log entry.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Detail menu (`/app/hidangan/:id`)
  - [x] 3.1 Extend the dish detail with image, portions and per-ingredient costs
    - Show `DishImage` (or Placeholder_Art), a portions control (reads `?portions=` and `?slot=`), the Engine total, and an ingredient list with quantity, unit, per-ingredient cost when available, price source badge and update time.
    - A portions change triggers a new Engine request. The frontend does not scale numbers.
    - An ingredient without a price shows "harga belum ada" and the total shows "Estimasi belum lengkap".
    - If the existing `/dishes/cost` response lacks per-line costs, extend the Engine output and serializer for it, with unit tests, instead of computing in the frontend.
    - _Requirements: 11.1, 11.2, 11.3, 11.5, 11.6_

  - [x] 3.2 Add the "Sudah punya" toggle and the aggregation step after "Simpan jadwal"
    - Store the toggle per `recipeId + commodityId` in device storage (slot-aware).
    - After "Simpan jadwal", request `/schedule/needs` and update the Needs_List query. If any ingredient is marked, show the Stock_Confirmation dialog (list of quantities, buttons "Kurangi dari daftar" and "Jangan kurangi") and send `owned` only after the user confirms. Declining keeps the list and the marks.
    - On Engine failure keep the previous list and show retry.
    - _Requirements: 11.4, 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7_

  - [x] 3.3 Write property test for stock confirmation
    - **Property 9: Stock subtraction needs confirmation**
    - Create `frontend/src/microapps/dapur/stockConfirm.property.test.ts`. For any set of marks without confirmation, the request has no `owned` field and the lines are unchanged.
    - **Validates: Requirements 12.4, 12.5, 12.6**

  - [x] 3.4 Checkpoint - detail menu
    - Run the touched frontend tests and `npm.cmd run lint`. Append a dated log entry.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Daftar kebutuhan (`/app/daftar`)
  - [x] 4.1 Build the Needs_List screen
    - Create `frontend/src/microapps/dapur/Daftar.tsx` and replace the temporary route. Show the lines from `/schedule/needs` grouped by commodity category with family quantity, unit and Engine cost, and the Engine total.
    - Checking an item stores a boolean per `weekStart:commodityId` on the device. A check is not a purchase and does not change Actual_Spend.
    - Show text that this is a manual list and not a store cart. No product, promo, cart or checkout element.
    - Empty state (no Saved_Schedule) with an action to `/app/dapur`. An incomplete total shows "Estimasi belum lengkap".
    - Loading, error with retry, and offline states.
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.7, 17.1_

  - [x] 4.2 Reconcile `/app/minggu` with the Needs_List
    - Make the shopping view in `/app/minggu` link to `/app/daftar` or render the same component, reading the same query so both show equal numbers. Add a test that both screens show the same total for the same fixture.
    - _Requirements: 13.6_

  - [x] 4.3 Checkpoint - Daftar
    - Run the touched frontend tests and `npm.cmd run lint`. Append a dated log entry.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Tunda / Keinginan (`/app/tunda`)
  - [x] 5.1 Add the product link to the wishlist model and the form
    - Extend `state/wishlist.ts` with optional `productLink` and `status` (`saved`, `cooling`, `evaluate`, `planned`, `postponed`, `dropped`). Existing stored items without the field keep working. No stored data is deleted.
    - Create `parseProductLink` in `frontend/src/lib/productLink.ts` as specified in the design.
    - Update the form: name, estimated price, optional link. Saving with an empty link works. An invalid link or scheme shows an inline error next to the field and keeps all input values.
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.6_

  - [x] 5.2 Write property tests for link validation and dropped wishes
    - **Property 10: Product link validation**
    - **Property 11: Dropped wishes are not savings**
    - Create `frontend/src/lib/productLink.property.test.ts` and `frontend/src/state/wishlist.property.test.ts` with fast-check. Include `javascript:`, `data:`, `file:` and `ftp:` examples.
    - **Validates: Requirements 14.2, 14.3, 14.4, 14.8**

  - [x] 5.3 Build the detail view, the flow and the hours of work
    - Detail shows the link (`target="_blank"`, `rel="noopener noreferrer"`), no metadata or price fetching, and no "verified" mark.
    - Flow: save, 7-day cooling-off (existing `coolingOff.ts`), evaluation with "Tetap rencanakan", "Tunda lagi", "Tidak jadi". "Tidak jadi" is excluded from any savings figure.
    - Show hours of work from `/tunda/hours-of-work` only when an income is set, otherwise "belum tersedia".
    - Empty, loading and error states; the form works offline.
    - _Requirements: 14.5, 14.6, 14.7, 14.8, 14.9, 14.10_

  - [x] 5.4 Checkpoint - Tunda
    - Run the touched frontend tests and `npm.cmd run lint`. Append a dated log entry.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Belanja (`/app/belanja`), closed
  - [x] 6.1 Build the closed Belanja page and the route guards
    - Create `frontend/src/app/Belanja.tsx`: short explainer (a future catalogue like grocery apps, no partnership claim), button "Buka daftar kebutuhan" to `/app/daftar`, no network call.
    - Route `belanja`, `belanja/*`, `keranjang`, `cart`, `checkout`, `bayar` and their sub-paths under `/app` to this page. The tile keeps the "Segera" badge. Search the codebase and remove any old cart or checkout UI or link so none remains reachable.
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5_

  - [x] 6.2 Write property test for the closed routes
    - **Property 15: Closed Belanja**
    - Create `frontend/src/app/belanja.property.test.tsx`. For generated paths with a closed segment, `AppRoutes` renders the Belanja page, and the page contains no price, product, cart or checkout element.
    - **Validates: Requirement 15.4**

  - [x] 6.3 Checkpoint - Belanja
    - Run the touched frontend tests and `npm.cmd run lint`. Append a dated log entry.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Barangku and Jual & Berbagi (device-only prototype)
  - [x] 7.1 Build the Barangku store and list
    - Create `frontend/src/microapps/barangku/` with a slot-aware store for `BarangkuItem` and `Listing`, and an IndexedDB helper `cukup-photos` with an object-URL fallback. Handle IndexedDB failure with a message and continue without a photo.
    - Build `/app/barangku`: list, add by name, empty state.
    - Create `SimulationNotice` with the text "Simulasi di perangkat ini — belum terlihat oleh orang lain".
    - _Requirements: 16.1, 16.3, 16.7, 16.9_

  - [x] 7.2 Build the Jual & Berbagi flow
    - Build `/app/jual`: pick item, Jual or Gratis, condition and photo (local file input only), preview showing exactly the fields the Listing shows, "Terbitkan", then status Dipesan and Diserahkan changed manually by the user. Show the notice on every step.
    - Jual requires a non-negative integer rupiah price, Gratis has no price. One active reservation per item. No child name, address or precise location is requested.
    - The Listing price is not shown as money received and is not read by Uang or any savings code.
    - _Requirements: 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 16.8, 16.9_

  - [x] 7.3 Write property test for listing transitions
    - **Property 16: Listing never becomes money**
    - Create `frontend/src/microapps/barangku/listing.property.test.ts`. Generate transition sequences; only `terbit -> dipesan -> diserahkan` is allowed, at most one active reservation per item, and no Listing value reaches the Uang or savings inputs.
    - **Validates: Requirements 16.6, 16.8**

  - [x] 7.4 Flip the registry status and check isolation
    - Set Barangku and Jual & Berbagi to `available` in the Module_Registry and update the registry test.
    - Write a property test for demo isolation across the new stores.
    - **Property 17: Demo isolation**
    - Create `frontend/src/state/demoIsolation.superapp.property.test.ts`. After any sequence of demo-slot operations (schedule, purchases, wishlist, checks, Barangku, Listings), the Personal_Profile storage keys are byte-equal.
    - **Validates: Requirements 16.10, 19.1, 19.2**

  - [x] 7.5 Checkpoint - Barangku
    - Run the touched frontend tests and `npm.cmd run lint`. Append a dated log entry.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 8. States, accessibility, copy and responsive checks
  - [x] 8.1 Complete empty, loading, error, offline and incomplete states
    - Audit Beranda, Dapur, Daftar, Tunda, Belanja, Barangku and Jual & Berbagi against the state list. Add missing states and tests. Offline with data shows a stale label; offline without data shows the limit and retry, with no invented number.
    - _Requirements: 17.1, 17.2, 17.3, 17.6, 3.6_

  - [x] 8.2 Accessibility and copy audit
    - Verify touch targets of at least 44 px, accessible names, focus styles, keyboard use of the calendar and sheets, and contrast of body text.
    - Add all new strings to `id.json` and `en.json`, and run the banned-words check (`npx.cmd vitest run src/i18n`). Check that no screen says an estimate is a balance, actual savings or money received, and that no screen gives medical, nutrition or investment advice.
    - _Requirements: 17.4, 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 5.7_

  - [x] 8.3 Update the viewport and touch-target e2e specs
    - Update `frontend/e2e/viewport.spec.ts` and `touch-targets.spec.ts` to cover `/app`, `/app/dapur`, `/app/daftar`, `/app/tunda`, `/app/belanja`, `/app/barangku`, `/app/jual` at 360x800, 390x844, 768x1024 and 1440x900, with no horizontal overflow.
    - _Requirements: 17.4, 17.5, 4.7_

  - [x] 8.4 Checkpoint - quality
    - Run `npm.cmd run lint` and `npx.cmd vitest run`. Append a dated log entry.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Playwright flows
  - [x] 9.1 Update the smoke test to the new main flow
    - In `frontend/e2e/smoke.spec.ts`: landing, "Try the demo family", Beranda, Dapur (budget and calendar visible), pick another day, "Lihat bahan", "Ganti menu" as a draft, "Simpan jadwal", Daftar shows aggregated items. Keep the accept tempe swap behaviour working through Dapur (tab "Harga bulan ini").
    - _Requirements: 20.2, 20.4_

  - [x] 9.2 Add e2e tests for Belanja and Tunda
    - Belanja route and old cart or checkout paths show the closed page. A Wishlist_Item saves with no link. An invalid link shows an inline error and keeps the input.
    - _Requirements: 20.3_

- [x] 10. Final verification and report
  - [x] 10.1 Run the full verification set
    - Run each command in its own call: `python scripts/hooks/engine_guard.py` (read `test_output.txt`), `npx.cmd vitest run`, `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run build:demo`, `npx.cmd playwright test`. Ruff via `uv run ruff check .` and `uv run ruff format --check .` in `backend`.
    - Record the exact command and reason for any command that cannot run. Do not start servers from the agent; if Playwright needs a running server, tell Dion the command instead and record "e2e not run".
    - _Requirements: 20.1, 20.6_

  - [x] 10.2 Write the final report
    - Append to `docs/HACKATHON_LOG.md` a dated entry with: changes, files changed, results of backend tests, Vitest, lint, build, build:demo and e2e, and the precise list of what still needs backend or API work (marketplace backend for Jual & Berbagi, Stok Rumah engine, Tagihan, store catalogue and partner APIs, actual-spend sync). Summarise the same in the chat.
    - _Requirements: 20.5_
## Notes

- State "Executing spec task superapp-v1 <id>" before editing for each task.
- Shell: one command per call, no `&&` chaining, no `cd` (use the working-directory option). Use `npm.cmd` and `npx.cmd`. Do not run git commands.
- Backend tests: run `python scripts/hooks/engine_guard.py` (or with a path relative to `backend/` for one file), then read `test_output.txt`. Do not rely on terminal echo.
- Do not start dev servers from the agent. Tell Dion the command.
- Fixtures are fictional. Do not use real profile values.
- Every property test (Properties 1 to 17) is required. Property tests carry the tag comment `Feature: superapp-v1, Property N: <text>`.
- Supersedes `docs/spec-prompts/super-app-home.md`. If a task conflicts with the spec prompt, the spec prompt wins.
- Open assumptions recorded in the design: the meaning of `portions` as a multiplier of the household meal, and the static demo behaviour for drafts that are not in the bundle.
- Append a dated entry to `docs/HACKATHON_LOG.md` after each top-level group.
- Checkpoints are not scheduled in the dependency graph.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3", "1.4"] },
    { "id": 3, "tasks": ["1.5", "1.6"] },
    { "id": 4, "tasks": ["1.7"] },
    { "id": 5, "tasks": ["2.1"] },
    { "id": 6, "tasks": ["2.2", "2.3"] },
    { "id": 7, "tasks": ["2.4", "2.5"] },
    { "id": 8, "tasks": ["2.6", "2.7"] },
    { "id": 9, "tasks": ["2.8"] },
    { "id": 10, "tasks": ["2.9"] },
    { "id": 11, "tasks": ["3.1"] },
    { "id": 12, "tasks": ["3.2"] },
    { "id": 13, "tasks": ["3.3"] },
    { "id": 14, "tasks": ["4.1"] },
    { "id": 15, "tasks": ["4.2"] },
    { "id": 16, "tasks": ["5.1"] },
    { "id": 17, "tasks": ["5.2", "5.3"] },
    { "id": 18, "tasks": ["6.1"] },
    { "id": 19, "tasks": ["6.2"] },
    { "id": 20, "tasks": ["7.1"] },
    { "id": 21, "tasks": ["7.2"] },
    { "id": 22, "tasks": ["7.3", "7.4"] },
    { "id": 23, "tasks": ["8.1"] },
    { "id": 24, "tasks": ["8.2"] },
    { "id": 25, "tasks": ["8.3"] },
    { "id": 26, "tasks": ["9.1"] },
    { "id": 27, "tasks": ["9.2"] },
    { "id": 28, "tasks": ["10.1"] },
    { "id": 29, "tasks": ["10.2"] }
  ]
}
```