# Batch C — Money first: Cukup as the family's money check-up + home assistant (2026-12-03)

Owner direction: Cukup is an app to manage family money and saving ("cukup-in uangnya"), working as a money check-up ("financial doctor") plus a home and family assistant. Beranda must lead with money, not food. Food stays the strongest *tool* for fixing the month, not the headline. Second: when a swap replaces a dish's main ingredient, the dish name must follow (Ayam Goreng Bumbu Kuning + tempe → Tempe Goreng Bumbu Kuning), deterministically from data.

Rules (unchanged): every rupiah is Engine output; no new money math in the UI; no investment, credit or medical advice (rules.md #10): the check-up only *shows* Engine facts and existing actions (swap, wait 7 days, budget), never tells people what to buy, borrow or invest. Fictional demo data. id/en copy, banned-words test green. Update tests, never loosen. No git, no deletions, no dev servers, no Playwright runs. Built-in readFile/grepSearch. Spec first: add Batch C requirements (EARS), design and tasks to `.kiro/specs/buku-resep/` as a new group (or a new spec `money-first`), then execute.

## 1. Context-aware dish names (Engine + data, no LLM)
- Data: each recipe gets `main_commodity_id` (the ingredient the dish is named after; telur_balado→telur_ayam_ras, ayam_goreng_bumbu_kuning→daging_ayam_ras, sambal_goreng_ayam→daging_ayam_ras, semur_daging→daging_sapi_1 (check the recipe file for which beef id it actually uses), tempe_orek→tempe, others: none) and `name_pattern_id` / `name_pattern_en` with one `{main}` slot ("{main} Goreng Bumbu Kuning", "{main} Balado", "Sambal Goreng {main}", "Semur {main}"). Commodities that can be a dish's main ingredient get `dish_label_id` / `dish_label_en` (Ayam / Chicken, Tempe / Tempeh, Telur / Egg, Daging / Beef (tahu is not in the seed yet; add a label only for commodities that exist), ...).
- Engine/API: wherever a dish is returned after swaps are applied (plan, rencana, swaps, schedule cost/needs, dish cost/delta when a swap is active, demo bundle), include `display_name_id` / `display_name_en`: the pattern filled with the label of the ingredient that now plays the main role; if the swap does not touch the main ingredient, or the recipe has no pattern, the original name. Pure function in the engine with unit + property tests (the name never changes when the main ingredient is unchanged; it always contains the new main label when it is swapped; deterministic).
- Frontend: every screen that shows a dish under an accepted swap uses `display_name_*` (Rencana/Harga & tukar swap card shows "Ayam Goreng Bumbu Kuning → Tempe Goreng Bumbu Kuning", Jadwal slot cards, Daftar, Beranda menu, detail header with a small "dari Ayam Goreng Bumbu Kuning" note). Regenerate the demo bundle with the script.

## 2. Beranda money-first (`/app`)
Order, top to bottom (keep the Buku Resep visual system: cards, photos only where they serve money):
1. Greeting + one line: "Cukup-in uang keluarga bulan ini." 
2. **Money hero card** (dark or green): "Sisa uang bulan ini" = the Engine's remaining after recorded posts (Dompet breathing-room number, Rp12.908.642 in demo) with the proportion bar (installments / food envelope / other meals) and "Lihat Uang".
3. **Cek kesehatan uang** (the check-up): 3 to 4 compact rows, each = one Engine fact + one existing action, status color by fact (no score, no grade invented by the UI):
   - Amplop lauk & sayur: "Kurang Rp91.358" → "Tukar hemat Rp148.956" (opens Harga & tukar).
   - Jadwal masak minggu ini: Engine estimate vs budget → "Buka Dapur".
   - Tunda: N barang menunggu, "tidak dihitung sebagai tabungan" → "Lihat Tunda".
   - Tagihan: "Segera" (honest, not built).
   If a fact is missing (offline / no profile data), the row says so; never a placeholder number.
4. **Hemat dari dapur** (the food lever, compact): one card "Menu hari ini" with a thumbnail row (today's meals, Engine cost) and the best accepted/available swap, using display names. No big food hero any more.
5. Module grid (available first, "Segera hadir" row), Jual & Berbagi teaser last.
- Bottom nav unchanged.

## 3. Positioning copy
- Landing hero (EN): headline "Make your family's money enough." sub-line "Cukup is a money check-up and home assistant: it finds where the month leaks — food prices, impulse buys, things you no longer use — and fixes it at home." Keep the tagline "Downgrade the bill, not your life." as a secondary line. Hero cards lead with the money facts (remaining, envelope shortfall, swap saving), then the recipe book.
- App: Beranda copy as above; `manifest.webmanifest` description to match. Do not use the domain name anywhere yet (not registered).

## 4. Tests and checkpoint
- Engine: display-name function unit + property tests; API tests for the new fields; demo bundle test.
- Frontend: Beranda order and check-up rows (each with data, missing data), display names on swap card, Jadwal and Daftar after a swap; landing hero copy test. Update e2e `smoke.spec.ts` / `buku-resep.spec.ts` for the new Beranda (do not run Playwright).
- Vitest for changed areas + `npm.cmd run lint`, redirected to files and read; backend via `python scripts/hooks/engine_guard.py` → `test_output.txt`. If the agent shell stops responding, say so in the log and stop; the orchestrator verifies in the cloud.
- Append a dated 2026-12-03 HACKATHON_LOG entry, mark tasks only with evidence, stop and summarise.
