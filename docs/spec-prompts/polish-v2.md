# Spec prompt: polish-v2 (fixes from external review, 2026-11-26)

Create spec `polish-v2` (requirements in EARS, design, tasks) from this file plus `docs/feedback/2026-11-26-gpt/` (read 00_START_HERE.md first, then 01, 02, 03, 05 and the three PNGs in visual/). The feedback folder is the source of detail; this file sets scope, priorities and the decisions already made by Dion and Claude. Follow all steering rules (engine owns all money math, npm.cmd/npx.cmd, one command per call, tests via scripts/hooks/engine_guard.py). Never use Dion's real profile values (income, installments, location) as fixtures.

## Confirmed diagnoses (reproduce with a test first, then fix)
- C02 quantity basis: weekly shopping lines show `total_qty_base` per ONE adult portion while `cost` is scaled to the family (e.g. cabai keriting 140 g shown, cost Rp41.664 = 140 g x Rp99.200/kg x portion factor 3000/1000). Fix in the engine: each shopping line also returns the family-scaled quantity (`qty_family_base = div_round_half_up(total_qty_base * portion_factor_permille, 1000)`), with a property test that `cost` reconciles with `qty_family_base` within the documented rounding rule. UI shows the family quantity. Same check for any other screen that shows quantities.
- C01 metric labels: the teal tile on Bulan ini labelled "Amplop lauk & sayur / Sisa amplop" shows the household breathing-room value. Define each money card (field, scope, period) and fix labels/fields: cooking-budget remaining/over (from budget_impact) vs household remaining after recorded items (from dompet). Negative = shortfall, never shown as positive remaining.
- C03 lifecycle: suggestion preview must not change the active plan; Terima applies to every screen (Rencana, Minggu, Belanja, Uang, Bulan ini) from the same active plan; Tolak keeps the plan; Batalkan restores; reload keeps the decision; double-click never double counts. Dompet must summarise changes per dish, never "Ganti slot N".

## Also in scope (P1)
- C04 Rencana decision card per visual/02_rencana.png: badge "Usulan · belum diterapkan", old -> new ingredient and resulting dish name, number of affected meals and period (from engine), potential savings, total after change, buttons "Terima perubahan" / "Tetap pakai <bahan lama>" (built from data, not hardcoded), note if one change is not enough to close the gap. After accept: "Perubahan diterapkan. Rencana dan daftar belanja diperbarui." + "Batalkan".
- C05 layout: `/app` is mobile-first single column; on desktop use a centred content width with grids that fit, no clipped numbers, no horizontal overflow at 360, 390, 768, 1440 widths.
- C06 Bulan ini per visual/01_bulan_ini.png: period -> one dominant impact number -> top drivers -> one suggestion with "Lihat perubahan" -> per-dish list -> source line. The "14x" tile becomes secondary or moves to Minggu.
- C07 language: no internal keys (daging_ayam_ras, slot numbers, snapshot hashes) in main flows; display names everywhere; app uses "kamu" consistently; landing fully English incl. badges ("Official", "Estimate", "Yours"); Telur Balado = "Telur Balado — eggs in chili sauce".
- C08 sources: show actual source scope (national average vs province) separate from the profile province; hash only in an audit/detail view.
- C09 Minggu: dates and meal times (e.g. "Sen 2 Nov · makan siang"), dish names follow the active change with a small "diubah" marker.
- C10 landing per visual/03_landing_desktop.png: hero left (headline, subheadline "See how food prices change your family's meals. Choose one practical swap and update your shopping list.", CTA "Try the demo family", secondary "See how it works", line "No bank login. Your household data stays on your device."), four supporting cards right (monthly impact, why it changed, one change to consider = potential monthly savings, ready for the week). Trust strip: "Official prices, clearly sourced · Calculated by code. Explained by AI. · Your local prices can override estimates". Roadmap becomes a small secondary section. Values come from the demo bundle.
- Demo isolation (A11): "Try the demo family" loads the fictional demo profile in a separate demo slot with a visible "Contoh fiktif" badge and an exit; it never overwrites or reveals a saved personal profile.
- Settings icon = gear, not sun.

## Visual direction (decision)
Move from many full-colour tiles to the calmer direction in the mockups: warm off-white/grey background, white cards, one green action colour for primary buttons and savings, coral only for increases/warnings, at most one extra accent. Keep Plus Jakarta Sans, the Cukup logo/icon set, rounded cards, the black pill only for short status. Mockups are concept references, not pixel-perfect; numbers always from engine/bundle.

## Out of scope
Roadmap features (Kartu etc.), bank login, analytics, deploy/publish, full PWA offline audit beyond keeping the current manifest and build working.

## Acceptance
A01-A13 from 03_ACCEPTANCE_DAN_RENCANA_5_HARI.md where in scope. Backend suite, lint, Vitest, build, build:demo and Playwright green; update Playwright smoke to: landing -> Try the demo family -> Bulan ini -> Lihat perubahan -> Terima perubahan -> Minggu Belanja shows tempe with family quantities -> Batalkan restores. Regenerate the demo bundle if engine outputs change. Append a dated entry to docs/HACKATHON_LOG.md and list status C01-C10 (fixed / not reproduced / deferred) in the final summary.
