# Requirements: Money first (Batch C)

Source: `docs/handoff/2026-12-03_BATCH_C_MONEY_FIRST.md` (read it first; it is the full brief).
Cukup is the family's money check-up and home assistant ("cukup-in uangnya"). Beranda leads with
money; food is the strongest tool to fix the month, not the headline. Every rupiah is Engine output.
No investment, credit or medical advice (rules.md #10). Fictional demo data only.

## R1 Context-aware dish names
1. Each recipe SHALL carry `main_commodity_id` (or null) and `name_pattern_id` / `name_pattern_en`
   with exactly one `{main}` slot when it has a main commodity.
2. Each commodity that can be a dish's main ingredient SHALL carry `dish_label_id` / `dish_label_en`.
3. WHEN a swap replaces the recipe's main commodity, the Engine SHALL return `display_name_id` /
   `display_name_en` = the pattern filled with the new commodity's label.
4. WHEN no swap touches the main commodity, or the recipe has no pattern, the display name SHALL equal
   the original name.
5. The display-name function SHALL be pure and deterministic, with unit and property tests.
6. The frontend SHALL show display names wherever a dish is shown under an accepted swap (swap card
   "A → B", Jadwal, Daftar, Beranda, recipe detail with a "dari <original>" note).

## R2 Beranda money first
1. Beranda SHALL show, in order: greeting with "Cukup-in uang keluarga bulan ini."; the money hero
   "Sisa uang bulan ini" with the proportion bar; "Cek kesehatan uang"; "Hemat dari dapur"; module
   grid; Jual & Berbagi teaser.
2. Each check-up row SHALL show one Engine fact and one existing action, colored by the fact; no score
   or grade is computed by the UI.
3. IF a fact is unavailable THEN the row SHALL say so and SHALL NOT show a placeholder number.
4. The Tagihan row SHALL be labelled "Segera" (not built).

## R3 Positioning copy
1. The landing hero SHALL read "Make your family's money enough." with the sub-line from the brief and
   keep "Downgrade the bill, not your life." as a secondary line.
2. The manifest description SHALL match. The domain SHALL NOT appear anywhere.

## R4 Tests and checkpoint
1. Engine, API, bundle and frontend tests per the brief; e2e specs updated but not run.
2. The demo bundle SHALL be regenerated with `scripts/make_demo_bundle.py`.
3. A dated 2026-12-03 HACKATHON_LOG entry SHALL be appended; tasks are checked only with evidence.
