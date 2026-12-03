# Requirements Document

## Introduction

Feature `polish-v2` fixes the issues found in the external review of 2026-11-26 (`docs/feedback/2026-11-26-gpt/`) and sets the visual direction for the demo. Scope and decisions come from `docs/spec-prompts/polish-v2.md`. The feature covers findings C01 to C10, demo isolation, the Settings icon, the calmer visual direction, regeneration of the demo bundle, and final verification.

Priority order: number integrity (C01, C02, C03), then layout (C04, C05, C06), then language and sources (C07, C08, C09), then landing and demo (C10, demo isolation).

Guiding rules:
- The Engine owns all money math. Money is integer rupiah. The frontend and the explainer never compute money.
- P0 findings (C01, C02, C03) are reproduced by a failing test before any fix is written.
- Mockups in `docs/feedback/2026-11-26-gpt/visual/` are concept references. Every number on screen comes from Engine output or the Demo_Bundle. No mockup number is pasted into production code.
- All fixtures are fictional. No real profile value (income, installments, location) is used as a fixture.

Out of scope: roadmap features, bank login, analytics, deploy or publish, and a full PWA offline audit beyond keeping the current manifest and build working.

## Glossary

- **Engine**: The pure Python module `backend/app/engine/` that computes all money values as integer rupiah.
- **API**: The FastAPI layer in `backend/app/api/` that validates input, calls the Engine, and serializes output.
- **Cukup_App**: The mobile-first React application served under `/app`.
- **Landing_Site**: The marketing website served at `/`.
- **Demo_Bundle**: The generated static data set built by `build:demo` from Engine output for the fictional demo family.
- **Demo_Slot**: Browser storage that is separate from the personal profile storage and holds only the fictional demo family and its decisions.
- **Personal_Profile**: The profile a real user saved in Cukup_App.
- **Shopping_Line**: One ingredient row of a weekly shopping list returned by the Engine.
- **Portion_Factor**: The household size multiplier in permille (1000 = one adult portion) applied by the Engine to a recipe line.
- **Qty_Base**: `total_qty_base`, the quantity of an ingredient for one adult portion, in grams, millilitres, or pieces.
- **Qty_Family_Base**: The Shopping_Line quantity scaled to the household, equal to `div_round_half_up(total_qty_base * portion_factor_permille, 1000)`.
- **Cooking_Budget**: The planner sub-budget for the cooked dishes. The label states whether rice is included.
- **Cooking_Budget_Balance**: The Engine value `budget_impact` that gives the remaining amount or the overrun of the Cooking_Budget against the Active_Plan total.
- **Household_Balance**: The Dompet value for the household remaining amount after the items recorded by the user.
- **Shortfall**: A negative balance, shown as an amount missing and never as a positive remaining amount.
- **Active_Plan**: The single month plan currently in force, produced by the Engine, from which every screen reads.
- **Suggestion**: An Engine-simulated ingredient swap that has not been accepted.
- **Suggestion_Preview**: The display of a Suggestion with before and after values, which does not change the Active_Plan.
- **Decision**: The user's recorded response to a Suggestion: accepted, rejected, or undone.
- **Potential_Savings**: The Engine-computed reduction in plan cost a Suggestion would produce if accepted. It is not money already saved.
- **Source_Scope**: The geography and period of the price data actually used (for example national average for 2026-11), separate from the Personal_Profile province.
- **Audit_View**: A detail view that shows technical provenance such as the snapshot hash.
- **Display_Name**: The human-readable, localized name of an ingredient or dish.
- **Internal_Key**: A machine identifier such as `daging_ayam_ras`, a slot number, or a snapshot hash.
- **Bulan_Ini_Screen**: The Cukup_App home screen at `/app`.
- **Rencana_Screen**: The Cukup_App plan screen at `/app/rencana`.
- **Minggu_Screen**: The Cukup_App weekly menu and shopping screen at `/app/minggu`.
- **Dompet_Screen**: The Cukup_App money screen at `/app/dompet`, titled "Uang" in navigation.
- **Decision_Card**: The card on the Rencana_Screen that presents one Suggestion with its accept and keep actions.
- **Smoke_Test**: The Playwright end-to-end test of the main demo flow.
- **Hackathon_Log**: The file `docs/HACKATHON_LOG.md`.

## Requirements

### Requirement 1: Shopping quantity basis (C02, A02, A07)

**User Story:** As a parent doing the weekly shopping, I want the quantity and the cost of each ingredient to use the same household basis, so that the amount I buy matches the price I see.

#### Acceptance Criteria

1. THE Engine SHALL return Qty_Family_Base as a non-negative integer in base units (g, ml or pcs) for every Shopping_Line, computed as `div_round_half_up(total_qty_base * portion_factor_permille, 1000)`.
2. THE Engine SHALL compute the cost of each Shopping_Line as a non-negative integer rupiah value, using `div_round_half_up(Qty_Family_Base * price_per_reference_unit, reference_unit_base)`, rounded once per line.
3. THE Engine SHALL compute each shopping list total as the sum of the rounded Shopping_Line costs, with no additional rounding applied to the total.
4. THE Engine SHALL retain `total_qty_base` in the Shopping_Line output as the one-adult-portion quantity, unchanged by the Portion_Factor.
5. WHEN the Minggu_Screen displays a Shopping_Line, THE Cukup_App SHALL display Qty_Family_Base as the quantity of that line.
6. FOR ALL valid Shopping_Lines, the Shopping_Line cost SHALL equal `div_round_half_up(Qty_Family_Base * price_per_reference_unit, reference_unit_base)` (property test using Hypothesis, at least 100 generated examples per run).
7. FOR ALL valid shopping lists, the list total SHALL equal the sum of the line costs exactly, with a difference of 0 rupiah (property test using Hypothesis, at least 100 generated examples per run).
8. WHEN a regression test runs a Shopping_Line with `total_qty_base` of 140 g, a price of Rp99.200 per kg and a Portion_Factor of 3000 permille, THE Engine SHALL return a Qty_Family_Base of 420 g and a cost of Rp41.664 (fictional-fixture variant of the review case).
9. WHEN the regression test for Requirement 1 runs against the code base before the fix is applied, THE regression test SHALL fail.
10. WHEN any Cukup_App screen other than the Minggu_Screen displays an ingredient quantity next to a cost, THE Cukup_App SHALL display the quantity on the same household basis as that cost, or SHALL label the quantity as per one adult portion.
11. WHERE a shopping total differs from the sum of the dish costs of the same period, THE Minggu_Screen SHALL display a note naming the cause of the difference as per-line rounding, scope difference, or both, together with the difference in rupiah.
12. IF `portion_factor_permille` is less than 0 or `total_qty_base` is negative, THEN THE Engine SHALL reject the Shopping_Line with an error indicating the invalid input and SHALL return no partial shopping list.

### Requirement 2: Money card definitions and labels (C01, A01)

**User Story:** As a parent, I want each money card to say exactly what it measures, so that I do not confuse the cooking budget with what is left for the whole household.

#### Acceptance Criteria

1. THE Cukup_App SHALL show on every money card a label, a scope, a period (calendar month in YYYY-MM form), and a value, where the value originates from exactly one named Engine or Dompet field and the label and scope are not shared with any other money card on the same screen.
2. THE Cukup_App SHALL source the Cooking_Budget remaining or overrun only from the Cooking_Budget_Balance, in integer rupiah, with the currency shown as IDR.
3. THE Cukup_App SHALL source the household remaining amount after recorded items only from the Household_Balance, in integer rupiah, with the currency shown as IDR.
4. WHEN the Bulan_Ini_Screen shows a card about the Cooking_Budget, THE Cukup_App SHALL label the card as the cooking budget ("Amplop lauk & sayur") and SHALL show the Cooking_Budget_Balance.
5. WHEN the Bulan_Ini_Screen or the Dompet_Screen shows the Household_Balance, THE Cukup_App SHALL label the card as the household remaining amount after recorded items and SHALL list every recorded item that the balance covers, each with its name and its integer rupiah amount, so that the listed amounts sum exactly to the difference between income and the Household_Balance.
6. IF the Cooking_Budget_Balance or the Household_Balance is negative, THEN THE Cukup_App SHALL show the absolute value as a Shortfall with the wording for an amount missing, and SHALL NOT show a minus sign on the Shortfall value.
7. THE Cukup_App SHALL show, next to the label of the Cooking_Budget and of the overall food budget, an explicit statement that rice is included or that rice is excluded, and the statement SHALL match the setting used by the Engine for that budget.
8. WHEN a Suggestion is not accepted, THE Cukup_App SHALL exclude the Potential_Savings of that Suggestion from the Cooking_Budget_Balance and from the Household_Balance, so that both balances are identical before and after the Suggestion is shown.
9. THE Cukup_App SHALL describe Potential_Savings as a potential reduction of plan cost, SHALL describe an accepted change as a lower plan cost, and SHALL NOT use wording that describes either as money already saved.
10. IF the user skipped the income input, THEN THE Cukup_App SHALL show the Household_Balance and the hours of work as "not available", SHALL NOT display any rupiah amount or hour count in their place, and SHALL still show the Cooking_Budget_Balance.
11. WHERE the C01 finding is tested, THE regression test SHALL use a fictional fixture in which the Cooking_Budget_Balance and the Household_Balance have different values, SHALL assert that the two cards show different values, and SHALL fail when run against the code before the fix is applied.
12. IF the regression test for the C01 finding cannot reproduce the same-value symptom, THEN THE Cukup_App team SHALL record the finding as "not reproduced" in the Hackathon_Log, with the fixture, the command used, and the observed output as evidence.

### Requirement 3: Suggestion lifecycle (C03, A03, A04, A05)

**User Story:** As a parent, I want to preview, accept, reject, and undo a swap with consistent results on every screen, so that I can trust the plan and the shopping list.

#### Acceptance Criteria

1. WHILE a Suggestion is in Suggestion_Preview, THE Cukup_App SHALL keep the Active_Plan, the shopping lists, and the Dompet_Screen values identical to their values before the preview opened, and SHALL label the preview "Usulan · belum diterapkan".
2. WHEN the user accepts a Suggestion, THE Cukup_App SHALL replace the Active_Plan with the Engine-computed plan that includes the swap within 2 seconds of the accept action.
3. WHEN the Active_Plan changes, THE Cukup_App SHALL display values on the Rencana_Screen, the Minggu_Screen weekly menu, the Minggu_Screen shopping list, the Dompet_Screen, and the Bulan_Ini_Screen that all come from the same Active_Plan version, with every rupiah total on these screens equal to the Engine total for that version.
4. WHEN the user rejects a Suggestion, THE Cukup_App SHALL keep the Active_Plan unchanged and SHALL record the Decision as rejected.
5. WHEN the user undoes an accepted Suggestion, THE Cukup_App SHALL restore the Active_Plan computed by the Engine for the state before that Suggestion, and SHALL update all screens listed in criterion 3 within 2 seconds.
6. IF other Decisions depend on a Suggestion that the user undoes, THEN THE Cukup_App SHALL request the Engine to recompute those dependent Decisions, SHALL discard each Decision that the Engine reports as no longer valid, and SHALL keep each Decision that the Engine reports as still valid.
7. WHEN the user reloads the app or navigates away from a screen and back, THE Cukup_App SHALL show the Active_Plan that results from applying the recorded Decisions, with no difference in any rupiah value compared to before the reload or navigation.
8. WHEN the user activates the accept action more than once for the same Suggestion, THE Cukup_App SHALL apply the swap exactly once and SHALL count the Potential_Savings exactly once.
9. IF a request to accept, reject, or undo fails, THEN THE Cukup_App SHALL keep the previous Active_Plan and the previous recorded Decisions on every screen, SHALL show an error message indicating the action failed and can be retried, and SHALL NOT show the success message.
10. WHEN a Suggestion is accepted successfully, THE Cukup_App SHALL show the message "Perubahan diterapkan. Rencana dan daftar belanja diperbarui." and an action "Batalkan".
11. THE Dompet_Screen SHALL show one summary entry per dish with accepted changes and an expandable detail list of those changes, and SHALL NOT display any entry whose title matches "Ganti slot" followed by a number.
12. IF the Active_Plan total exceeds the Cooking_Budget after a swap, THEN THE Cukup_App SHALL state on the Rencana_Screen that the budget is still exceeded and SHALL show the excess as an integer rupiah amount equal to the Active_Plan total minus the Cooking_Budget.
13. FOR ALL sequences of accept and undo actions on the same Suggestion, the Active_Plan after an equal number of accepts and undos SHALL equal the Active_Plan before the first accept (property test using Hypothesis on the Engine, or a state-machine test on the frontend store).
14. FOR ALL repeated accept actions of the same Suggestion, the Active_Plan after N accepts, for N from 1 to 10, SHALL equal the Active_Plan after one accept (idempotence property).
15. THE regression test for the C03 finding SHALL reproduce the preview-changes-the-plan symptom with a fictional fixture and SHALL fail before the fix is applied, or the finding SHALL be recorded as "not reproduced" with the evidence in the Hackathon_Log.

### Requirement 4: Rencana decision card (C04, A06)

**User Story:** As a parent, I want the swap decision to show what changes, for how many meals, and what it saves, so that I can decide with context.

#### Acceptance Criteria

1. WHEN a Suggestion exists, THE Rencana_Screen SHALL show a Decision_Card with the badge "Usulan · belum diterapkan".
2. THE Decision_Card SHALL show the old ingredient, the new ingredient, and the resulting dish name, each as a Display_Name.
3. THE Decision_Card SHALL show the number of affected meals as an integer and the period of those meals as a start date and an end date, both taken from Engine output.
4. THE Decision_Card SHALL show the Potential_Savings and the Active_Plan total after the change, both as integer rupiah from Engine output with the currency "IDR".
5. THE Decision_Card SHALL show the primary action "Terima perubahan" and the secondary text action "Tetap pakai" followed by one space and the Display_Name of the old ingredient, built from the Suggestion data.
6. THE Decision_Card SHALL show the note "Bisa dibatalkan setelah diterima".
7. IF the Active_Plan total after the change is greater than the Cooking_Budget, THEN THE Decision_Card SHALL state that one change is not enough and SHALL show the remaining gap, defined as the Active_Plan total after the change minus the Cooking_Budget, as integer rupiah from Engine output.
8. THE Rencana_Screen SHALL show the Cooking_Budget, the Active_Plan total, and the Cooking_Budget_Balance as integer rupiah from Engine output.
9. WHILE the Active_Plan total exceeds the Cooking_Budget, THE Rencana_Screen SHALL show the budget bar with a limit marker positioned at the Cooking_Budget value and a label stating the overrun amount in rupiah, and SHALL NOT show the bar as filled to 100% without the marker and the label.
10. WHEN a Suggestion swaps a protein, THE Decision_Card SHALL NOT contain any text stating or implying that taste or nutrition is identical, equal, or unchanged.
11. WHERE the Decision_Card shows a food illustration, THE Cukup_App SHALL size the illustration so that the Potential_Savings and both actions are fully visible without vertical scrolling at a 390×844 viewport.
12. IF the Engine output for a Decision_Card value (meal count, meal period, Potential_Savings, Active_Plan total, or remaining gap) is missing or fails to load, THEN THE Rencana_Screen SHALL show a message indicating the value is unavailable in place of that value, SHALL disable "Terima perubahan", and SHALL NOT display any locally computed substitute number.

### Requirement 5: Responsive layout (C05, A08, A13)

**User Story:** As a user on a phone or a desktop browser, I want every number and card to fit its container, so that no amount is cut off.

#### Acceptance Criteria

1. WHILE the viewport width is between 320 px and 767 px inclusive, THE Cukup_App SHALL render every route as a single-column layout.
2. WHILE the viewport width is 768 px or more, THE Cukup_App SHALL render the content in a horizontally centred container with a maximum width of 1200 px, and every card grid SHALL fit within the container width with no card extending beyond the container edges.
3. WHEN the Cukup_App renders at 360×800, 390×844, 768×1024, and 1440×900, THE Cukup_App SHALL show no horizontal scrollbar on any route listed in the router, with the document scroll width less than or equal to the viewport width.
4. WHEN a money value of at least Rp1.000.000 and up to Rp999.999.999.999 is shown, THE Cukup_App SHALL show every digit and the "Rp" prefix in full, without truncation, ellipsis, or clipping by the container, at each viewport listed in criterion 3.
5. WHILE the browser zoom is 200 percent or the language is set to English, THE Cukup_App SHALL show every money value in full, without truncation, ellipsis, or clipping by the container, and SHALL show no horizontal scrollbar at 390×844.
6. THE Dompet_Screen SHALL wrap description text only at word boundaries, and SHALL NOT break a word across lines unless the single word is wider than its container.
7. THE dish detail screen SHALL size the number card to the height of its own content, and the number card height SHALL NOT change when the ingredient list length changes.
8. THE bottom navigation of the Cukup_App SHALL pad itself by the device safe-area inset at the bottom edge, and when the page is scrolled to its end, the last content element SHALL be fully visible above the bottom navigation.
9. THE Cukup_App SHALL provide a visible keyboard focus indicator and a non-empty accessible name for every interactive element on the Bulan_Ini_Screen, the Rencana_Screen, and the Decision_Card.
10. THE Landing_Site SHALL render as a responsive website at 390×844 and at 1440×900, with no horizontal scrollbar and no content clipped by the viewport at either size.

### Requirement 6: Bulan ini hierarchy (C06)

**User Story:** As a parent opening the app, I want one clear impact number followed by its causes and one suggested action, so that I know what changed and what to do.

#### Acceptance Criteria

1. THE Bulan_Ini_Screen SHALL present content in this order: period, one dominant impact number, top cost drivers, one suggestion with a "Lihat perubahan" action, the per-dish list, and a source line.
2. THE Bulan_Ini_Screen SHALL show as the dominant impact number the Engine-computed change in cost of the same menu compared with the previous month, as an integer rupiah amount with a sign and a percentage change, and the number SHALL use the largest font size of any element on the screen.
3. WHEN the impact number is an increase, THE Bulan_Ini_Screen SHALL show the number in the coral colour with an upward direction marker (arrow or "+" sign) that remains visible when the screen is rendered in greyscale.
4. THE Bulan_Ini_Screen SHALL show the two cost drivers with the largest absolute Engine-computed rupiah change, each with its name and its amount. IF the Engine reports fewer than two drivers, THEN THE Bulan_Ini_Screen SHALL show the drivers available and no placeholder rows.
5. WHERE the Engine reports offsetting drivers (drivers whose change has the opposite sign to the net delta), THE Bulan_Ini_Screen SHALL show a sentence stating that other ingredients offset part of the increase, together with the Engine-computed total offset amount.
6. WHEN the user activates the control for the full driver list, THE Bulan_Ini_Screen SHALL show every driver returned by the Engine, and the sum of the displayed driver amounts SHALL equal the net delta shown as the impact number, with a difference of Rp 0.
7. WHEN the user activates "Lihat perubahan", THE Cukup_App SHALL open the Suggestion_Preview on the Rencana_Screen within 300 ms and without changing the saved menu.
8. THE Bulan_Ini_Screen SHALL show the "14×" card as a secondary element below the suggestion and with a smaller font size than the impact number, or the Minggu_Screen SHALL show the card and the Bulan_Ini_Screen SHALL not show it.
9. THE Bulan_Ini_Screen SHALL show the per-dish list with each dish name as a Display_Name and its Engine-computed cost change in rupiah, with a direction marker that does not rely on colour alone.
10. WHILE the Demo_Slot is active, THE Bulan_Ini_Screen SHALL show the badge "Contoh fiktif" in the same visible screen area as the period.
11. THE Cukup_App SHALL show a four-tab bottom navigation labelled Dapur, Pasar, Uang, and Tunda, in that order, on every top-level screen.
12. THE dish detail screen SHALL show the before cost, the after cost, the delta (all in integer rupiah), the period, and the basis "per makan keluarga", and SHALL show the direction of each driver with a marker that does not rely on colour alone.
13. IF the AI explainer fails, does not respond within 5 seconds, or the device is offline, THEN THE Cukup_App SHALL still show all Engine numbers that are available, omit the explainer text, and show no blocking error dialog.

### Requirement 7: Language and display names (C07, A09)

**User Story:** As a user, I want names and wording in one clear language and voice, so that the app reads as one product.

#### Acceptance Criteria

1. WHILE any main flow screen is displayed, THE Cukup_App SHALL show Display_Names for ingredients and dishes and SHALL NOT show Internal_Keys, slot numbers, or snapshot hashes.
2. THE Cukup_App SHALL address the user as "kamu" in every Indonesian string, including onboarding, and SHALL NOT use "Anda", "anda", or "Bapak/Ibu" in any Indonesian string.
3. THE Landing_Site SHALL render all visible text in English, including the source badges "Official", "Estimate", and "Yours" and all ingredient and dish Display_Names, and SHALL NOT render any Indonesian-language string.
4. WHILE the Cukup_App language is English, THE Cukup_App SHALL show the Display_Name of Telur Balado as "Telur Balado — eggs in chili sauce".
5. WHEN the user switches the language, THE Cukup_App SHALL translate menus, source badges, Display_Names, error messages, and helper text on the current screen within 300 ms and SHALL keep the user on the same screen with unsaved input retained.
6. THE Cukup_App SHALL NOT include the words "boros", "irit", or "hemat" (case-insensitive, including inflected forms such as "berhemat" and "penghematan") in any Indonesian UI string, and SHALL use "cukup", "tukar pintar", or "ruang napas" where a term for that concept is needed. The label "Potensi hemat" is allowed only where the approved brief copy uses it for Potential_Savings (Bulan ini card, Rencana savings band); all other uses of "hemat" stay forbidden.
7. THE Cukup_App SHALL NOT display text that gives medical advice, nutrition advice, or investment advice in any language.
8. WHEN the Cukup_App displays the child portion assumption, THE Cukup_App SHALL label it as a cost assumption and SHALL NOT use the words "nutrition", "gizi", "healthy", or "sehat" in that label or its helper text.
9. THE Cukup_App SHALL use the title "Uang" for the Dompet_Screen in both the navigation item and the page heading when the language is Indonesian.
10. THE Cukup_App SHALL render the Settings entry with a gear icon and SHALL NOT render a sun icon for it.
11. IF a Display_Name is missing for an ingredient or dish, THEN THE Cukup_App SHALL show a name derived from the item's data key with separators replaced by spaces and each word capitalized, SHALL write one development-console message naming the missing item and language, and SHALL continue rendering the screen without error.

### Requirement 8: Source scope and provenance (C08, A10)

**User Story:** As a user, I want to know where each price came from and for which area and month, so that I do not mistake a national average for my province price.

#### Acceptance Criteria

1. THE Cukup_App SHALL show the Source_Scope (national or province name, and the period as month and year) as a label separate from the Personal_Profile province, on every screen that displays a price.
2. IF the price data used is a national average, THEN THE Cukup_App SHALL show a fallback statement that the prices are national averages on every screen that mentions the source, including the Pasar screen and onboarding.
3. IF the price data used is a national average, THEN THE Cukup_App SHALL NOT use the phrase "di provinsimu" on any screen.
4. THE Cukup_App SHALL show the snapshot hash only in the Audit_View and on no other screen.
5. THE Cukup_App SHALL show each price with exactly one badge from "official", "estimate", or "yours".
6. WHEN the user saves a local price override, THE Cukup_App SHALL show the ingredient name, the unit (g, ml, or pcs), the original source badge, the original price period, and an action that returns the ingredient to the source price.
7. IF a local price override is entered with a missing unit, a unit outside g, ml, and pcs, or a price that is not a positive whole number of rupiah, THEN THE Cukup_App SHALL reject the value, SHALL show an error message identifying the invalid field, and SHALL keep the previously saved price unchanged.
8. WHEN a local price override is saved or reset, THE Cukup_App SHALL recompute all affected prices, dish costs, and monthly totals through the Engine and SHALL show the updated values on the current screen.
9. THE Pasar screen SHALL show "Harga per kg" and "Dampak ke biaya menu bulan ini" as two separate labeled values, where the first is an integer rupiah price per kg and the second is an integer rupiah amount computed by the Engine.
10. THE API SHALL include `"currency": "IDR"` and a `price_snapshot_id` in every response that contains a money value.
11. IF the Engine fails to recompute after a local price override is saved or reset, THEN THE Cukup_App SHALL keep the previous computed values, SHALL show an error message indicating that the update failed, and SHALL offer a retry action.

### Requirement 9: Minggu menu dates and meal times (C09, A07)

**User Story:** As a parent planning the week, I want each meal listed with its date and time and its active dish name, so that I know what to cook and when.

#### Acceptance Criteria

1. THE Minggu_Screen SHALL label each meal with the weekday abbreviation, the day of month, the month abbreviation, and the meal time name, in the format "Sen 2 Nov · makan siang".
2. THE Minggu_Screen SHALL NOT label any meal with only "Hari N" or a slot number.
3. THE Minggu_Screen SHALL list every calendar date of the plan month, from date 1 through the last date of that month (28, 29, 30, or 31), with no date omitted and no date from another month included.
4. THE Minggu_Screen SHALL show for each meal the name of the dish that results from the Active_Plan.
5. WHEN a meal dish name differs from the dish in the baseline plan because of an accepted Suggestion, THE Minggu_Screen SHALL show the marker "diubah" beside that meal.
6. IF a meal dish name equals the dish in the baseline plan, THEN THE Minggu_Screen SHALL NOT show the marker "diubah" beside that meal.
7. THE Minggu_Screen shopping list SHALL show, for each ingredient line, the ingredient Display_Name, the Qty_Family_Base with its unit (g, ml, or pcs), the cost in integer rupiah, and the source badge (official, reference estimate, or yours), and SHALL show one total equal to the sum of the displayed line costs.
8. WHEN the user accepts a swap from chicken to tempe, THE Minggu_Screen shopping list SHALL include a tempe line with its Qty_Family_Base within 1 second of the acceptance.
9. WHEN the user undoes the swap, THE Minggu_Screen shopping list SHALL remove every tempe line that the swap added, SHALL restore the chicken lines, and SHALL update the total to the value it had before the swap, within 1 second of the undo.

### Requirement 10: Landing site (C10, A13)

**User Story:** As a visitor, I want to understand the product in one screen and start the demo, so that I can see how it works without an account.

#### Acceptance Criteria

1. WHEN a visitor loads the Landing_Site at a viewport of 1440×900, THE Landing_Site SHALL show the headline "Downgrade the bill, not your life." and the subheadline "See how food prices change your family's meals. Choose one practical swap and update your shopping list." fully visible without scrolling.
2. WHEN a visitor loads the Landing_Site at a viewport of 1440×900, THE Landing_Site SHALL show the primary call to action "Try the demo family" and the secondary call to action "See how it works" fully visible without scrolling.
3. WHEN a visitor activates "Try the demo family", THE Landing_Site SHALL open the Cukup_App with the demo household loaded, without requiring an account, sign-in, or any form input.
4. WHEN a visitor activates "See how it works", THE Landing_Site SHALL scroll to or reveal the three-step line "Understand → Choose → Shop" within 1000 ms.
5. IF the data handling of the Cukup_App has not been verified as keeping household data on the device and requiring no bank login, THEN THE Landing_Site SHALL NOT show the line "No bank login. Your household data stays on your device."
6. WHERE the data handling of the Cukup_App has been verified as keeping household data on the device and requiring no bank login, THE Landing_Site SHALL show the line "No bank login. Your household data stays on your device."
7. WHILE the viewport width is 1024 px or more, THE Landing_Site SHALL show the hero on the left and the four supporting cards on the right.
8. WHILE the viewport width is below 1024 px, THE Landing_Site SHALL stack the hero and the four supporting cards in a single column, with no horizontal scrolling at widths from 360 px to 1023 px.
9. THE Landing_Site SHALL show exactly four supporting cards, in this order: "monthly impact", "why it changed", "one change to consider" labelled "potential monthly savings", and "ready for the week".
10. THE Landing_Site SHALL display on each supporting card only values that are present in the Demo_Bundle, with money shown as integer rupiah formatted by the frontend without recomputation.
11. IF the Demo_Bundle is missing or fails to load, THEN THE Landing_Site SHALL show on each supporting card a placeholder with no figures, SHALL show a message indicating the demo data is unavailable, and SHALL keep the headline and call-to-action buttons visible.
12. THE Landing_Site SHALL show a trust strip with exactly three statements: "Official prices, clearly sourced", "Calculated by code. Explained by AI.", and "Your local prices can override estimates".
13. THE Landing_Site SHALL show the three-step line "Understand → Choose → Shop".
14. THE Landing_Site SHALL show the roadmap as a section placed below the hero, the supporting cards, and the trust strip, with a heading font size smaller than the hero headline.
15. THE Landing_Site SHALL NOT show claims of traction, user counts, user results, or competition rubric compliance, unless each claim is backed by a verified source recorded in the project documentation.

### Requirement 11: Demo isolation (A11)

**User Story:** As a visitor with a saved personal profile, I want the demo to stay separate from my data, so that trying the demo cannot overwrite or reveal my profile.

#### Acceptance Criteria

1. WHEN the user activates "Try the demo family", THE Cukup_App SHALL load the fictional demo family into the Demo_Slot and display the demo home screen within 1000 ms.
2. WHILE the Demo_Slot is active, THE Cukup_App SHALL show the badge "Contoh fiktif" and an action to exit the demo on every screen.
3. WHILE the Demo_Slot is active, THE Cukup_App SHALL read and write Decisions, price overrides, and wishlist items only in the Demo_Slot.
4. WHEN the user activates "Try the demo family" and a Personal_Profile exists, THE Cukup_App SHALL leave every stored value of the Personal_Profile unchanged.
5. WHILE the Demo_Slot is active, THE Cukup_App SHALL NOT display, read, or use any value from the Personal_Profile, including province, household size, budget, income, installments, Decisions, price overrides, and wishlist items.
6. WHEN the user exits the demo, THE Cukup_App SHALL discard the Demo_Slot contents and return to the Personal_Profile home screen if a Personal_Profile exists, or to the first onboarding question if none exists.
7. THE Cukup_App SHALL NOT write any demo value to the Personal_Profile storage.
8. WHEN the user opens the Settings delete-data action, THE Cukup_App SHALL display which storage (Personal_Profile or Demo_Slot) will be deleted and SHALL delete data only after the user confirms. IF the user cancels, THEN THE Cukup_App SHALL leave all storage unchanged.
9. WHEN the user edits the Personal_Profile, THE Cukup_App SHALL list the values that will be recalculated before saving, SHALL keep all existing Decisions, price overrides, and wishlist items after saving, and SHALL NOT delete any stored data as a side effect of the edit.
10. IF writing to the Demo_Slot fails, THEN THE Cukup_App SHALL show an error indicating the demo could not be loaded or saved, SHALL leave the Personal_Profile storage unchanged, and SHALL keep the user in the demo or on the screen where the action started.
11. FOR ALL sequences of demo load, demo actions, and demo exit (sequence length 0 to 50 actions), the Personal_Profile storage after the sequence SHALL equal the Personal_Profile storage before the sequence (property or state test).

### Requirement 12: Visual direction

**User Story:** As a user, I want a calm and readable interface that keeps the Cukup identity, so that the numbers stand out.

#### Acceptance Criteria

1. THE Cukup_App and THE Landing_Site SHALL use a warm off-white or warm grey page background and a white (#FFFFFF-equivalent) background on every card, where the page background has a lightness higher than 90% and a colour saturation lower than 15%.
2. THE Cukup_App and THE Landing_Site SHALL use exactly one green action colour for primary buttons and for savings amounts, and SHALL NOT use that green for increases or warnings.
3. THE Cukup_App and THE Landing_Site SHALL use the coral colour only for price increases and warnings, and SHALL NOT use coral for primary buttons, savings, decoration, or any other purpose.
4. THE Cukup_App and THE Landing_Site SHALL use at most one accent colour in addition to the page background, white card, green action, coral, and text colours.
5. THE Cukup_App and THE Landing_Site SHALL render all text in the Plus Jakarta Sans typeface, SHALL display one single Cukup logo asset on every page, and SHALL draw all icons from one icon set.
6. WHERE the black pill is displayed, THE Cukup_App SHALL limit its content to status text of at most 24 characters on a single line without wrapping, and SHALL NOT use the black pill for any other content.
7. THE Cukup_App SHALL keep at least 50% of the cards visible on any single screen filled with the white card background and SHALL NOT fill every card on a screen with a solid colour.
8. THE Cukup_App SHALL meet a measured contrast ratio of at least 4.5:1 for body text (below 18 pt regular or 14 pt bold) and at least 3:1 for large text and for interactive component boundaries, measured against the actual background behind the element.
9. WHILE the viewport width is 390 px or narrower (phone viewport), THE Cukup_App SHALL size every interactive element (buttons, links, inputs, toggles, tabs) at a minimum of 44×44 px, including padding.
10. THE Cukup_App SHALL render every mockup-derived image at its original aspect ratio without stretching or cropping.
11. THE Cukup_App SHALL NOT embed any mockup PNG file as page content, so that no loaded page resource references a mockup PNG file.

### Requirement 13: Honest states (A12)

**User Story:** As a user, I want loading, error, stale, offline, and missing-input states to be shown honestly, so that I never see a made-up number.

#### Acceptance Criteria

1. WHILE a request for a money value is in progress, THE Cukup_App SHALL show a loading indicator in place of that value and SHALL NOT show any placeholder money value (including "Rp 0", "Rp -", or a zero-filled amount).
2. IF a request fails or does not complete within 10 seconds, THEN THE Cukup_App SHALL show an error message indicating that the data could not be loaded, SHALL show a retry action, SHALL NOT show a previously loaded value as the current value, and SHALL keep the user's entered inputs unchanged.
3. WHEN the user activates the retry action, THE Cukup_App SHALL repeat the failed request and SHALL show the loading state defined in criterion 1 until the request succeeds or fails.
4. WHILE the device is offline and a cached value exists, THE Cukup_App SHALL show the cached value together with a label stating the price period (month and year) or the last update date of that value, and SHALL show an indicator that the device is offline.
5. IF the device is offline and no cached value exists, THEN THE Cukup_App SHALL show a message explaining that this data needs a connection, SHALL NOT show a loading state for longer than 1 second after offline status is detected, and SHALL NOT show any money value.
6. WHEN the Tunda screen has 0 items, THE Tunda screen SHALL show an empty state that explains the 7-day cooling-off benefit and SHALL NOT add the fictional example as a user item.
7. IF the income basis for the hours of work is missing or is 0, THEN THE Tunda screen SHALL show the text "not available" (in the active UI language) instead of a number of hours, and SHALL NOT show 0 hours or a computed value.
8. THE Tunda screen SHALL show, for each item, the end date of its 7-day wait, calculated as the item's creation date plus 7 days.
9. THE Cukup_App SHALL keep the existing web manifest valid and SHALL complete the production build with exit code 0.

### Requirement 14: Demo bundle and engine regeneration

**User Story:** As a developer, I want the demo data to stay in sync with the Engine, so that the landing page and demo numbers are traceable to Engine output.

#### Acceptance Criteria

1. WHEN a change in this feature alters any Engine output, THE build process SHALL regenerate the Demo_Bundle from the Engine before the change is committed, and THE regenerated Demo_Bundle SHALL replace the previously committed Demo_Bundle in full.
2. THE Demo_Bundle SHALL be generated only from the fictional demo household data in `data/seed/demo_household.json` and the Engine, and THE Demo_Bundle SHALL contain no value entered by hand.
3. THE Demo_Bundle SHALL contain a `price_snapshot_id` and `"currency": "IDR"` in each group of money values, and every money value in the Demo_Bundle SHALL be an integer number of rupiah.
4. WHEN the test suite runs, THE test suite SHALL regenerate the Demo_Bundle from the Engine and SHALL fail if the regenerated result differs in any byte from the committed Demo_Bundle.
5. IF the regenerated numbers differ from any of the brief example numbers (Rp20.503, Rp17.577, Rp17.550, Rp13.971 to Rp14.821, Rp1.300.000, Rp148.956), THEN THE Hackathon_Log SHALL record a dated entry listing each brief example number, the corresponding regenerated Engine number, and the difference in rupiah, and THE committed Demo_Bundle SHALL use the regenerated Engine numbers for all of them.
6. THE production code SHALL NOT contain any of the brief example numbers (20503, 17577, 17550, 13971, 14821, 1300000, 148956, and their formatted forms) as literal values.
7. THE test suite SHALL measure line coverage of `backend/app/engine/` and SHALL fail if coverage is below 95 percent.
8. IF Demo_Bundle regeneration fails, THEN THE build process SHALL exit with a non-zero status, SHALL report an error naming the failing step, and SHALL leave the committed Demo_Bundle unchanged.

### Requirement 15: Smoke test and final verification

**User Story:** As the owner, I want one end-to-end flow and a full verification run, so that I can trust the result before merging.

#### Acceptance Criteria

1. WHEN the Smoke_Test runs, THE Smoke_Test SHALL execute these steps in order and SHALL fail at the first step whose expected result is not observed within 10 seconds: (a) open the landing page; (b) activate "Try the demo family"; (c) open the Bulan_Ini_Screen; (d) activate "Lihat perubahan"; (e) activate "Terima perubahan"; (f) open the Belanja tab of the Minggu_Screen and find at least 1 tempe line that shows its Qty_Family_Base; (g) activate "Batalkan"; (h) confirm that 0 tempe lines remain and that the plan total, in integer rupiah, equals the baseline total recorded before step (e).
2. THE Smoke_Test SHALL run only against the Demo_Slot, SHALL NOT read, create, or modify a Personal_Profile, and SHALL leave the Personal_Profile data unchanged.
3. WHEN the final verification runs, THE verification SHALL run each of these commands and SHALL require exit code 0 from every one: the backend test suite, the ruff check, the ruff format check, the Vitest suite, the frontend build, `build:demo`, and the Playwright Smoke_Test.
4. IF a verification command is not run, THEN THE final verification SHALL record the exact command and the reason it was not run, and SHALL NOT report that command as passed.
5. IF a verification command exits with a non-zero code, THEN THE final verification SHALL report the command, its exit code, and the first failing test or error, and SHALL NOT report the verification as passed.
6. IF a Hypothesis property test fails, THEN THE agent SHALL show the minimal falsifying example reported by Hypothesis before applying any fix.
7. WHEN the work is complete, THE agent SHALL append one entry to the Hackathon_Log dated YYYY-MM-DD that states what was built, the spec and task reference, and the status of each of the 10 findings C01 to C10 as exactly one of fixed, not reproduced, or deferred.
8. WHEN the work is complete, THE final summary SHALL list each test suite and build that was run with its pass or fail result, and SHALL list the areas not tested, including at least PWA install, offline reconnect, and hosting deep links.
9. THE implementation SHALL be committed on a feature branch and SHALL NOT be pushed to `main`.

## Acceptance Traceability

| Brief ID | Criterion | Requirements |
|---|---|---|
| A01 | Money cards have definition, period, basis, and correct Engine field | 2 |
| A02 | Ingredient quantity and cost use the same unit and portion basis | 1 |
| A03 | Preview does not change the Active_Plan; accept updates all views | 3 |
| A04 | Reject changes nothing; double click does not double count | 3 |
| A05 | Undo gives a valid plan; dependent Decisions are recomputed | 3 |
| A06 | UI states when a Suggestion does not close the budget gap | 3, 4 |
| A07 | Dish names, quantities, and prices follow the active change | 1, 9 |
| A08 | No clipped amounts or horizontal overflow | 5 |
| A09 | No ingredient key, slot number, or hash in main flows | 7, 8 |
| A10 | Source follows actual geography and period; override has own provenance | 8 |
| A11 | Fictional demo never damages or exposes a personal profile | 11 |
| A12 | Loading, error, stale, offline, and missing input are honest | 2, 13 |
| A13 | Website and app layouts fit their function; app works without install | 5, 10, 13 |

Finding coverage: C01 → 2; C02 → 1; C03 → 3; C04 → 4; C05 → 5; C06 → 6; C07 → 7; C08 → 8; C09 → 9; C10 → 10. Demo isolation → 11. Visual direction and Settings icon → 7, 12. Demo_Bundle regeneration → 14. Smoke test, verification, and log → 15.
