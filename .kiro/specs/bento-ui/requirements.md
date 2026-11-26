# Requirements Document

## Introduction

The bento-ui feature restyles the existing Cukup frontend into a bento-grid visual system and adds a marketing landing page plus new app screens. One Vite application and one build serve both the English marketing landing page at `/` and the Bahasa Indonesia PWA at `/app/*`.

The feature also includes a prerequisite engine fix, executed first: the weekly shopping list must apply the swaps accepted in the monthly plan, so that the shopping list matches the planned dishes.

All rupiah figures and percentages shown in the UI come from engine endpoints or the demo bundle. The UI formats integers it receives and performs no money arithmetic. The Kartu (credit card bill check) engine and screen are out of scope and belong to a separate spec named `kartu`.

Source brief: `docs/spec-prompts/bento-ui.md` (approved by the owner).

## Glossary

- **Frontend**: The Vite + React + TypeScript + Tailwind CSS v4 application in `frontend/`.
- **Landing_Page**: The English marketing page served at route `/`.
- **PWA**: The installable Progressive Web App served under route `/app/*`, in Bahasa Indonesia with an English toggle.
- **Router**: The Frontend routing layer that maps URL paths to the Landing_Page and PWA screens.
- **PWA_Manifest**: The web app manifest of the PWA.
- **Engine**: The pure Python domain module in `backend/app/engine/`.
- **Shopping_Engine**: The Engine module `shopping.py` that computes weekly shopping lists.
- **Planner**: The Engine module `planner.py` that produces the monthly plan and suggested swaps.
- **Accepted_Swap**: A swap suggested by the Planner that the user has accepted, replacing one ingredient in a recipe with another using a ratio in permille.
- **Slot**: One planned dish assignment in the monthly plan (a `SlotAssignment`).
- **Staples**: Daily staple quantities added to every weekly shopping list.
- **Week_Slot_Cost**: The Rupiah cost of one Slot computed by the Engine with Accepted_Swaps applied.
- **Demo_Bundle**: The pre-generated static JSON data set from which the Frontend reads values when no backend is used (built by `build:demo`).
- **Design_Tokens**: The Tailwind v4 `@theme` definitions of fonts, colors, radii, and spacing.
- **BentoGrid**: The shared layout component that arranges Tile components in a grid.
- **Tile**: The shared card component with variants white, colored, and brand.
- **Island**: The shared black pill HUD component (`#0A0A0C` background, white text, shadow, optional leading dot).
- **TabBar**: The shared floating black pill navigation component of the PWA.
- **Badge**: The shared source badge component showing Official, Reference, or Yours.
- **Number_Formatter**: The Frontend utility that formats integer rupiah and basis-point values for display using integer operations only.
- **Bps**: Basis points, an integer where 10000 equals 100 percent.
- **Bulan_Ini_Screen**: The PWA home screen "Bulan ini".
- **Rencana_Screen**: The PWA monthly plan screen "Rencana".
- **Minggu_Screen**: The PWA weekly screen "Minggu ini" with Menu and Belanja views.
- **Detail_Screen**: The PWA dish detail screen "Detail hidangan".
- **Pasar_Screen**: The PWA Market Radar screen "Pasar".
- **Harga_Sheet**: The PWA bottom sheet "Harga di pasarku" for entering a user price override.
- **Dompet_Screen**: The PWA wallet screen "Dompet".
- **Tunda_Screen**: The PWA "Tunda Dulu" wishlist screen.
- **User_Override**: A price entered by the user in integer rupiah per kilogram, stored on the device and passed to the Engine as `user_overrides`.
- **Guard_Script**: The command `python scripts/hooks/engine_guard.py` that runs the backend test suite and writes output to `test_output.txt`.
- **Smoke_Test**: The Playwright end-to-end test described in Requirement 20.

## Requirements

### Requirement 1: Shopping list applies accepted swaps

**User Story:** As a family cook, I want the weekly shopping list to reflect the swaps I accepted, so that I buy the substitute ingredient and not the original one.

#### Acceptance Criteria

1. WHEN the Shopping_Engine computes a weekly shopping list for a Slot whose recipe contains an ingredient replaced by an Accepted_Swap, THE Shopping_Engine SHALL include the substitute commodity in the list.
2. WHEN the Shopping_Engine applies an Accepted_Swap, THE Shopping_Engine SHALL scale the substitute quantity by the swap `ratio_permille` using `div_round_half_up`.
3. WHEN the Shopping_Engine applies an Accepted_Swap to a Slot, THE Shopping_Engine SHALL omit the replaced commodity quantity of that Slot from the list.
4. WHEN the accepted swap is ayam to tempe in recipe `ayam_goreng_bumbu_kuning`, THE Shopping_Engine SHALL list tempe, scaled by `ratio_permille`, and SHALL list no ayam for the Slots of that recipe in that week.
5. WHERE no Accepted_Swap applies to a Slot, THE Shopping_Engine SHALL use the recipe lines of that Slot unchanged.
6. THE Shopping_Engine SHALL return a total equal to the sum of its line costs, with each line rounded once.
7. THE Shopping_Engine SHALL use integer arithmetic only, with no `float`, and SHALL import no framework or I/O library.
8. THE Shopping_Engine SHALL return identical output, including line ordering by commodity id, for identical inputs.
9. IF an Accepted_Swap references a commodity absent from the commodity catalogue, THEN THE Shopping_Engine SHALL raise an `EngineValidationError` naming the commodity.

### Requirement 2: Shopping list reconciles with plan costs

**User Story:** As a family cook, I want the weekly shopping total to agree with the plan, so that the numbers I see are consistent and auditable.

#### Acceptance Criteria

1. THE Engine SHALL document in the design the per-line rounding rule that defines the permitted difference between the shopping total of a week and the sum of that week's Week_Slot_Cost values plus Staples cost.
2. FOR ALL generated households, price sets, plans, and Accepted_Swap sets, THE shopping total of a week SHALL equal the sum of that week's Week_Slot_Cost values plus the Staples cost, within the per-line rounding tolerance documented under criterion 1 (property).
3. FOR ALL generated inputs, THE shopping list of a week with Accepted_Swaps SHALL contain no commodity quantity attributable to a replaced ingredient of a swapped Slot (property).
4. THE Engine test suite SHALL include a Hypothesis property test in `backend/tests/property/` for criteria 2 and 3 and a unit test for the ayam to tempe example in Requirement 1.
5. WHEN the shopping engine fix is complete, THE Demo_Bundle SHALL be regenerated so that weekly shopping lists include tempe and no ayam for the swapped Slots.

### Requirement 3: Routing

**User Story:** As a visitor, I want a landing page at the root and the app under `/app`, so that I can learn about Cukup and then open it.

#### Acceptance Criteria

1. WHEN a visitor opens path `/`, THE Router SHALL render the Landing_Page in English.
2. WHEN a visitor opens a path beginning with `/app`, THE Router SHALL render the PWA in Bahasa Indonesia.
3. THE PWA SHALL keep the existing English demo toggle.
4. THE Frontend SHALL be one Vite application producing one build for both the Landing_Page and the PWA.
5. THE PWA_Manifest SHALL set `start_url` to `/app`.

### Requirement 4: Design tokens

**User Story:** As a designer, I want the visual tokens defined once, so that every screen has a consistent bento look with readable contrast.

#### Acceptance Criteria

1. THE Design_Tokens SHALL define the font Plus Jakarta Sans at weights 400 through 800, self-hosted as woff2 files so the font renders offline.
2. THE Frontend SHALL set heading letter-spacing to -0.04em.
3. THE Design_Tokens SHALL define page background `#ECECEF`, white tile `#FFFFFF`, ink `#0B0C10`, and secondary text `#3A3F4B` and `#4A4F5C`.
4. THE Design_Tokens SHALL define the tile colors blue `#1E4FD6`, coral `#C8381F`, purple `#5B3FE0`, teal `#0B6E6E`, and graphite `#22252C`.
5. THE Design_Tokens SHALL define white text on each colored tile with a contrast ratio of at least 4.5:1.
6. THE Design_Tokens SHALL define the brand gradient `linear-gradient(140deg,#FF7A45 0%,#E8442A 45%,#9B1F3A 100%)` with a diagonal white sheen, and THE Frontend SHALL apply the brand gradient to hero and brand tiles only.
7. THE Frontend SHALL apply the gloss `linear-gradient(135deg,rgba(255,255,255,.22),transparent 55%)` to colored tiles.
8. THE Design_Tokens SHALL define semantic colors: cost increase `#8F2A12` on light backgrounds and `#FFB4A3` on dark backgrounds, saving `#0F5F86`, and saving highlight `#7CF0B0` on dark backgrounds.
9. THE Design_Tokens SHALL define Badge colors: Official `#E8F1FF` on `#0B3D91`, Reference `#FFF1D6` on `#6B4300`, and Yours `#D6F7E5` on `#0E5A34`.
10. THE Design_Tokens SHALL define tile radius between 24px and 26px, pill radius 999px, and gap between tiles between 8px and 10px.
11. THE Frontend SHALL give every interactive element a touch target of at least 44px by 44px.

### Requirement 5: Shared components

**User Story:** As a developer, I want shared bento components, so that the Landing_Page and every PWA screen reuse one visual language.

#### Acceptance Criteria

1. THE Frontend SHALL provide the components BentoGrid, Tile, Island, TabBar, and Badge.
2. THE Tile SHALL support the variants white, colored, and brand.
3. THE Island SHALL render a black pill (`#0A0A0C`) with white text, a shadow, and an optional leading dot.
4. THE TabBar SHALL render a floating black pill with the active tab shown in white.
5. THE Badge SHALL render the price source as Official, Reference, or Yours using the Badge colors from the Design_Tokens.
6. WHEN a value moves up or down, THE Frontend SHALL show the symbol ▲ or ▼ with a sign next to the value, in addition to color.
7. THE Number_Formatter SHALL round percentage display to whole percent using integer operations on Bps, with no floating-point arithmetic.
8. WHERE a detail view is shown, THE Frontend SHALL display the exact Bps value.
9. THE Frontend SHALL perform no money arithmetic and SHALL only format integers received from engine endpoints or the Demo_Bundle.

### Requirement 6: Landing page header and bento grid

**User Story:** As a visitor, I want a bento overview of what Cukup does, so that I understand the product at a glance.

#### Acceptance Criteria

1. THE Landing_Page SHALL render a header with the wordmark "cukup.", navigation links, and an "Open the app" link to `/app`.
2. THE Landing_Page SHALL render a BentoGrid with 4 columns at viewport widths of 760px and above and 2 columns below 760px.
3. THE Landing_Page SHALL render these tiles: Why it went up (dish drivers), Monthly re-price island, Market Radar island, a brand tile with "cukup." and "Downgrade the bill, not your life.", One-tap swaps, Tunda Dulu showing "30 h", Dompet island, PWA install, and "Every price has a source" with Badges.
4. THE Landing_Page SHALL read every displayed value from the Demo_Bundle.

### Requirement 7: Landing page content sections

**User Story:** As a visitor, I want to see why families keep Cukup and how it works, so that I can decide to try it.

#### Acceptance Criteria

1. THE Landing_Page SHALL render a "Why families keep Cukup" section with six points: Save without downgrading; Real prices, not guesses; No bank login, no ads; Answers in 10 seconds; Money you can see as time; Numbers you can audit.
2. THE Landing_Page SHALL render a section "One app for living on enough" with a micro-app grid.
3. THE micro-app grid SHALL show Dapur, Pasar, Dompet, and Tunda Dulu as black tiles marking apps live in the demo.
4. THE micro-app grid SHALL show Kartu, Langganan, Peta Utang, Energi, Rak Swap, Lungsuran, and Siaga as white tiles marking apps coming next.
5. THE Landing_Page SHALL render a "How it works" section with four steps.
6. THE Landing_Page SHALL render a call-to-action "Try the demo family".
7. THE Landing_Page SHALL render a footer listing the data sources and the statement "Demo household is fictional".

### Requirement 8: Bulan ini screen

**User Story:** As Sari, I want a home screen summarizing this month, so that I see the rupiah impact of price changes and what to do next.

#### Acceptance Criteria

1. THE Bulan_Ini_Screen SHALL display a top Island reading "▲ Rp<total_impact> vs Oktober", where total_impact comes from the `/market/movers` response.
2. THE Bulan_Ini_Screen SHALL display a brand tile "Naik Rp<total_impact>" with the top 2 movers by impact.
3. THE Bulan_Ini_Screen SHALL display a purple tile with an Island showing the first change of the Planner as human text, in the form "Tempe goreng gantikan ayam goreng", together with its savings, linking to the Rencana_Screen.
4. THE Bulan_Ini_Screen SHALL display a small tile "14×" with this week's cook count, linking to the Minggu_Screen.
5. THE Bulan_Ini_Screen SHALL display a small tile "▲ x%" for the most-increased dish, linking to the Detail_Screen.
6. THE Bulan_Ini_Screen SHALL display a teal envelope tile showing `over_by` or `remaining` from the Engine budget result.

### Requirement 9: Rencana screen

**User Story:** As Sari, I want to accept or decline suggested swaps, so that the month plan fits my budget.

#### Acceptance Criteria

1. THE Rencana_Screen SHALL display the plan total, a progress bar, and an envelope marker.
2. THE Rencana_Screen SHALL display a suggestion card with the buttons "Terima" and "Tolak".
3. WHEN the user selects "Terima", THE Rencana_Screen SHALL display the plan total after the change and a "Batalkan" button.
4. WHEN the user selects "Batalkan" after accepting, THE Rencana_Screen SHALL return the suggestion card to its initial state.
5. WHEN the user selects "Tolak", THE Rencana_Screen SHALL display the alternatives text.
6. THE Rencana_Screen SHALL treat accept and decline as client-side choices and SHALL take the totals from the Engine fields `baseline_total` and `total`.

### Requirement 10: Minggu ini screen

**User Story:** As a family cook, I want the week's menu and shopping list in one place, so that I can shop and cook without planning.

#### Acceptance Criteria

1. THE Minggu_Screen SHALL display a segmented control with the views "Menu" and "Belanja" and a selector for weeks 1 through 4.
2. WHEN the "Menu" view is selected, THE Minggu_Screen SHALL display the Slots of the selected week grouped by day according to `slots_per_day`.
3. WHEN the "Belanja" view is selected, THE Minggu_Screen SHALL display the response of `/plan/shopping-list` for the selected week, with a Badge on each line and the list total.
4. WHEN the user has accepted a swap on the Rencana_Screen, THE Minggu_Screen SHALL display tempe and no ayam in the Belanja view for the swapped Slots.

### Requirement 11: Detail hidangan screen

**User Story:** As Sari, I want to see why a dish got more expensive, so that I can choose a swap or check my own market price.

#### Acceptance Criteria

1. THE Detail_Screen SHALL display the price before and after, with ▲ or ▼, the rupiah change, and the percent change.
2. THE Detail_Screen SHALL display driver bars, source Badges, and the template explanation.
3. THE Detail_Screen SHALL display a link to the swap suggestion.
4. THE Detail_Screen SHALL display a link "Harga di pasarku beda?" that opens the Harga_Sheet.
5. THE Detail_Screen SHALL display exact Bps values in addition to the whole-percent values.

### Requirement 12: Pasar screen

**User Story:** As Sari, I want to see which price movers matter to my menu, so that I know what changed in my province.

#### Acceptance Criteria

1. THE Pasar_Screen SHALL group price movers into the sections "Menambah biaya" and "Mengurangi biaya".
2. THE Pasar_Screen SHALL display an "Ubah harga" button on each mover row.
3. WHEN the user selects "Ubah harga" on a row, THE Pasar_Screen SHALL open the Harga_Sheet for that commodity.

### Requirement 13: Harga di pasarku sheet

**User Story:** As Sari, I want to enter the price I actually pay at my market, so that the numbers match my reality.

#### Acceptance Criteria

1. THE Harga_Sheet SHALL display the official price of the commodity with its Badge.
2. THE Harga_Sheet SHALL provide a numeric input for rupiah per kilogram.
3. IF the input contains a non-digit character, THEN THE Harga_Sheet SHALL reject the input and SHALL display an error message.
4. WHEN the user selects Save with a valid integer, THE Harga_Sheet SHALL store the User_Override on the device and SHALL re-query the Engine with `user_overrides` containing that value.
5. WHEN a User_Override is stored, THE Badge for that commodity SHALL show "Punyamu".
6. WHEN the user selects reset, THE Harga_Sheet SHALL remove the User_Override and SHALL restore the official price and its Badge.
7. THE Harga_Sheet SHALL parse the input as an integer and SHALL perform no floating-point arithmetic.

### Requirement 14: Dompet screen

**User Story:** As Sari, I want to see how much free money remains and how much Dapur saved, so that I feel the benefit of smart swaps.

#### Acceptance Criteria

1. THE Dompet_Screen SHALL label the former "Ruang napas" as "Sisa uang bebas".
2. THE Dompet_Screen SHALL display as hero the savings from Dapur this month, taken from the Engine.
3. THE Dompet_Screen SHALL display a breakdown list whose items come from the Engine response.

### Requirement 15: Tunda Dulu screen

**User Story:** As a user, I want Tunda Dulu to keep working in the new style, so that the cooling-off wishlist remains available.

#### Acceptance Criteria

1. THE Tunda_Screen SHALL retain the existing behavior of the Tunda Dulu feature.
2. THE Tunda_Screen SHALL render using BentoGrid, Tile, and Island components and the Design_Tokens.

### Requirement 16: TabBar navigation

**User Story:** As a user holding a phone in one hand, I want a floating tab bar, so that I can switch between the main apps.

#### Acceptance Criteria

1. THE TabBar SHALL provide four tabs: Dapur, Pasar, Uang (Dompet), and Tunda.
2. WHEN the user selects a tab, THE Router SHALL navigate to the matching PWA screen and THE TabBar SHALL show that tab as active.

### Requirement 17: Data integrity and provenance

**User Story:** As an auditor, I want every number in the UI to be traceable to the Engine, so that I can trust the displayed figures.

#### Acceptance Criteria

1. THE Frontend SHALL display every rupiah amount as an integer formatted by the Number_Formatter, from an engine endpoint or the Demo_Bundle.
2. THE Frontend SHALL show a Badge for the source of every displayed price.
3. THE PWA SHALL use the labels "cukup", "tukar pintar", and "Sisa uang bebas" and SHALL use none of the words "boros", "irit", or "hemat" in UI copy.

### Requirement 18: Frontend tooling and tests

**User Story:** As a maintainer, I want the new UI covered by automated checks, so that regressions are caught.

#### Acceptance Criteria

1. THE Frontend SHALL include Vitest unit tests for the Number_Formatter, including whole-percent rounding from Bps and sign and arrow rendering.
2. THE Frontend SHALL include Vitest tests for the Harga_Sheet input validation covering digit-only acceptance and non-digit rejection.
3. WHEN frontend commands are run, THE development workflow SHALL use `npm.cmd` and `npx.cmd`.
4. WHEN backend tests are run, THE development workflow SHALL use the Guard_Script.

### Requirement 19: Execution order

**User Story:** As a maintainer, I want the engine fix done first, so that the UI is built on correct shopping data.

#### Acceptance Criteria

1. THE implementation plan SHALL order the work of Requirements 1 and 2 before any Frontend work.
2. WHEN the engine fix is complete, THE implementation plan SHALL regenerate the Demo_Bundle before Frontend screens that read shopping data are built.

### Requirement 20: Acceptance criteria for the feature

**User Story:** As the owner, I want a single definition of done, so that I can merge with confidence.

#### Acceptance Criteria

1. WHEN the feature is complete, THE lint command, the Frontend build, `build:demo`, the Vitest suite, and the backend suite run by the Guard_Script SHALL all pass.
2. WHEN the feature is complete, THE Smoke_Test SHALL pass for this journey in order: open the Landing_Page, select "Open the app", reach the Bulan_Ini_Screen, select "Terima" on the Rencana_Screen, open the Belanja view of the Minggu_Screen, and see tempe listed.
3. THE feature SHALL exclude the Kartu engine and screen, which belong to the separate spec `kartu`.
