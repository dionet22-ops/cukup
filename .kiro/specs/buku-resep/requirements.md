# Requirements: Buku Resep (Dapur becomes a recipe book), Batch A

Source: `docs/handoff/2026-12-02_BATCH_A_BUKU_RESEP.md`. Design reference: `docs/design/2026-12-02/`
(`DapurResep`, `ResepDetail`, `ResepCaraMasak`, `ModeMasak`, `TambahJadwal` `.dc.html`).

Global constraints: every rupiah figure is Engine output and the UI only formats integers; demo data
is fictional; copy lives in `id.json` and `en.json` and passes the banned-words test; touch targets
are at least 44 px; no health, nutrition or timing claims in cooking steps.

## R1 Recipe steps (data)
1. Every recipe in `data/seed/recipes.json` SHALL have `steps_id` and `steps_en`, each a list of 4 to
   6 objects `{ "title", "text" }`, with the same length in both languages.
2. Step text SHALL contain no cooking times, no numbers, and no health or nutrition claims.
3. `telur_balado` SHALL use exactly the four steps of `ResepCaraMasak.dc.html`.
4. `GET /api/v1/recipes` SHALL return `steps_id`, `steps_en` and `ingredient_ids` (commodity ids in
   recipe line order) for every recipe.
5. The demo bundle SHALL be regenerated with `scripts/make_demo_bundle.py`, never edited by hand.

## R2 Demo bundle: every dish detail
1. The bundle SHALL hold a delta answer and a swaps answer for every recipe id.
2. WHEN the Engine refuses a recipe with HTTP 409 `missing_price`, the bundle SHALL store that real
   409 response (status 409) for the request key.
3. WHEN the offline client reads a stored 409 `missing_price` entry, it SHALL raise
   `MissingPriceApiError` (not `OfflineMiss`), so the UI shows "Estimasi belum lengkap".
4. The bundle SHALL hold the one-slot detail cost (portions 1..20) for every recipe and one
   `/dishes/ranking` request over all recipes in `GET /recipes` order (the Buku Resep grid).

## R3 Dapur opens on Resep
1. `/app/dapur` SHALL show three tabs: Resep (default), Jadwal, Harga & tukar, deep-linkable as
   `?tab=resep|jadwal|harga`. An unknown or missing value SHALL show Resep.
2. `/app/minggu` SHALL redirect to `/app/dapur?tab=jadwal`.
3. Beranda "Buka Dapur" SHALL open Resep. Links whose job is the schedule ("Atur jadwal di Dapur",
   "Ubah jadwal di Dapur", "Kembali ke Dapur" after a plan change, the saved-schedule card, the
   Bulan-ini week tile) SHALL open `?tab=jadwal`.
4. The Resep tab SHALL show the heading "Masak apa hari ini?", a sub-line with the recipe count and
   family size, and a 2-column grid of all recipes.
5. Each card SHALL be one link to `/app/hidangan/:recipeId` and show the dish image (fallback
   PlaceholderArt with "Foto menyusul"), name, Engine cost per cook at 1x family portion, Engine change
   vs the previous month (arrow + rupiah, or a dash when unchanged), and the display names of the first
   three ingredients in recipe line order.
6. WHEN the Engine lists a recipe as unpriced, its card SHALL show the chip "Estimasi belum lengkap"
   and "Harga <commodity> belum ada" and no rupiah figure.
7. WHEN at least one recipe is unpriced, one summary card below the grid SHALL name the missing
   commodity and open the existing own-price flow (HargaSheet) for it.

## R4 Recipe detail `/app/hidangan/:recipeId`
1. The page SHALL show a hero image with a back link to the Resep tab, the name, chips from the
   recipe tags plus the step count, and a cost card with the Engine cost for the chosen portions and
   the existing portions stepper.
2. WHEN portions are 1, the cost card SHALL show the Engine change vs the previous month. WHEN the
   Engine refuses the delta with `missing_price`, the card SHALL show "Estimasi belum lengkap".
3. Tabs Bahan | Cara masak SHALL switch the content, deep-linkable as `?view=cara`.
4. Bahan SHALL list each ingredient with name, family quantity, source badge, Engine line cost and an
   "Ada" checkbox with the existing owned-mark behaviour; then the existing swap hint card; then the
   price-driver breakdown, explanation and "Harga di pasarku beda?" in a collapsible section.
5. Cara masak SHALL show numbered step cards from `steps_id` / `steps_en`.
6. A sticky bottom bar SHALL offer "Tambah ke jadwal" (primary) and "Masak".

## R5 Mode masak `/app/hidangan/:recipeId/masak`
1. The screen SHALL show one step at a time with "Langkah n dari N", N progress segments
   (`role=progressbar`), the step title and text, and a close link back to the detail.
2. "Sebelumnya" SHALL be disabled on step 1; "Langkah berikutnya" SHALL advance; on the last step the
   primary button SHALL read "Selesai" and return to the detail.
3. Left and right arrow keys SHALL move between steps; the step heading SHALL receive focus on each
   change and the step label SHALL be announced politely. No timer; no step photos.

## R6 Tambah ke jadwal (bottom sheet)
1. The sheet SHALL show the dish name and Engine cost per cook, day chips for the visible week (the
   demo week in demo mode), and meal choices Pagi / Siang / Malam.
2. Each meal choice SHALL read "Masih kosong · diisi <dish>" for an empty slot or
   "<current dish> · akan diganti" for a filled one, based on the draft if one exists, else the saved
   schedule.
3. The sheet SHALL say the change becomes a draft and nothing is saved until "Simpan jadwal".
4. "Masukkan ke draf · lihat jadwal" SHALL set the slot in the Draft_Schedule through the existing
   `setSlot` reducer (portions kept for a replaced slot, 1 for an empty slot), and navigate to
   `/app/dapur?tab=jadwal&day=<date>`, where the Jadwal tab selects that day and shows the draft bar.
5. The saved schedule and the Needs_List SHALL NOT change until "Simpan jadwal".
6. The sheet SHALL trap focus, close on Escape and return focus to its opener.

## R7 Photos
1. The UI SHALL use `/dishes/<recipe_id>.webp` when present and PlaceholderArt otherwise. The agent
   adds no images.

## R8 Tests and checkpoint
1. Vitest SHALL cover the Resep tab, card states (cost / missing_price / no photo), detail tabs, mode
   masak navigation and the add-to-schedule sheet (empty vs replace, draft only); existing tests that
   assumed Dapur opens on Jadwal SHALL be updated.
2. `frontend/e2e/smoke.spec.ts` SHALL be updated and `frontend/e2e/buku-resep.spec.ts` added (not run
   locally).
3. Backend tests SHALL cover steps, ingredient order and the bundle detail coverage.
