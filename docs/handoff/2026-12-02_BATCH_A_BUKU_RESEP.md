# Batch A — Dapur becomes a recipe book (Buku Resep), 2026-12-02

Owner approved the design. Design reference (exact layout, spacing, colors, copy): `docs/design/2026-12-02/*.dc.html` (read them with readFile; inline styles are the spec; `/_blob/...` image URLs in them are only design placeholders). This batch: DapurResep, ResepDetail, ResepCaraMasak, ModeMasak, TambahJadwal. Batch B (other pages) comes later in a separate prompt.

Rules (unchanged): every rupiah is Engine output; the UI only formats integers; no new money math in the frontend. Fictional demo data only. Copy in id.json and en.json; banned-words test stays green. Update tests instead of loosening them. Touch targets >= 44 px. No git, no deletions, no dev servers, no Playwright runs (the orchestrator runs e2e in the cloud). Use built-in readFile / grepSearch / fileSearch, not PowerShell searches. Write a spec first: create `.kiro/specs/buku-resep/` (requirements in EARS, design, tasks) from this file, then execute the tasks.

## 1. Data: recipe steps
- Add to every recipe in `data/seed/recipes.json`: `steps_id` and `steps_en` (4 to 6 short imperative steps, each `{ "title": "...", "text": "..." }`), and `cook_tags` stays as is. Plain home-cooking guidance, no health or nutrition claims, no cooking times. Telur Balado must use exactly the 4 steps in `ResepCaraMasak.dc.html`.
- Update the recipe schema, the `GET /recipes` response (if recipes are served there) and its tests; regenerate the demo bundle with `scripts/make_demo_bundle.py` (never hand-edit).

## 2. Demo bundle: all 8 dish details
- Today the detail page of tumis_kangkung, tempe_orek and semur_daging shows "Perlu koneksi" in demo because their delta/cost responses are not in the bundle. The Engine refuses them with `missing_price` (no price for kecap_manis). Store the Engine's real error response in the bundle for those keys so the UI shows the honest "Estimasi belum lengkap" state instead of the offline message. Bundle the delta for the other dishes that are missing too. Test: every recipe id has a bundled detail answer (success or missing_price).

## 3. Dapur opens on "Resep"
- `/app/dapur` tabs: Resep (default) | Jadwal | Harga & tukar, deep-linkable as `?tab=resep|jadwal|harga`. Beranda "Buka Dapur" opens Resep. `/app/minggu` redirects to `/app/dapur?tab=jadwal`.
- Resep tab = `DapurResep.dc.html`: heading "Masak apa hari ini?", sub-line with recipe count and family size, 2-column card grid of all recipes. Card: `DishImage` (photo `/dishes/<recipe_id>.webp`, fallback PlaceholderArt "Foto menyusul"), name, Engine cost per cook for the household at 1x family portion, change vs previous month (▲/▼ + rupiah, from the Engine), first 3 ingredients by recipe line order (display names). A recipe whose cost is refused with `missing_price` shows the "Estimasi belum lengkap" chip + "Harga <commodity> belum ada", and one summary card below the grid links to the existing own-price flow (Pasar / Harga di pasarku) for that commodity.
- Whole card is one link to the detail page.

## 4. Recipe detail `/app/hidangan/:recipeId`
- Layout = `ResepDetail.dc.html`: hero photo with back button, name, chips from tags, cost card (Engine cost + ▲/▼ vs last month) with the existing portions stepper, tabs Bahan | Cara masak, ingredient rows (name, qty, source badge, Engine line cost, "Ada" checkbox = existing Sudah punya behaviour), the existing swap hint card, sticky bottom bar: "Tambah ke jadwal" (primary) and "Masak". Keep the existing price-driver breakdown and "Harga di pasarku beda?" below the ingredients (collapsed is fine).
- Cara masak tab = `ResepCaraMasak.dc.html` (numbered step cards from `steps_id/en`).

## 5. Mode masak `/app/hidangan/:recipeId/masak`
- `ModeMasak.dc.html`: one step per screen, "Langkah n dari N", progress segments, big step text, "Sebelumnya" / "Langkah berikutnya", last step shows "Selesai" back to the detail. Close button. No timer, no step photos unless a file exists. Keyboard and screen-reader friendly.

## 6. Tambah ke jadwal (bottom sheet)
- `TambahJadwal.dc.html`: day chips for the visible week (demo week in demo mode), meal choice Pagi/Siang/Malam showing "Masih kosong · diisi X" or "<current dish> · akan diganti", note that it becomes a DRAFT, primary button "Masukkan ke draf · lihat jadwal" that creates the draft through the existing draft mechanism and navigates to `/app/dapur?tab=jadwal` on that day with the draft bar visible. Nothing is saved until "Simpan jadwal". In the static demo this works for one change because single-slot swaps and fills are precomputed.

## 7. Photos
- The orchestrator adds `frontend/public/dishes/<recipe_id>.webp` for the 8 recipes (generated images, original). Do not add or download images yourself. If a file is missing, PlaceholderArt is correct.

## 8. Tests and checkpoint
- Vitest for the new tab, card states (cost / missing_price / no photo), detail tabs, mode masak navigation, the add-to-schedule sheet (empty slot vs replace, draft only). Update existing tests that assumed Dapur opens on Jadwal.
- Update `frontend/e2e/smoke.spec.ts` and add `frontend/e2e/buku-resep.spec.ts`: Beranda → Buka Dapur → Resep grid → Telur Balado → Cara masak → Mode masak next/prev → Tambah ke jadwal (Selasa, Pagi) → Jadwal shows draft → Simpan jadwal → Daftar changes. Do not run Playwright.
- Run vitest for changed areas and `npm.cmd run lint` once each, redirected to files you read. Backend tests via `python scripts/hooks/engine_guard.py` then read `test_output.txt`.
- Append a dated 2026-12-02 HACKATHON_LOG entry. Mark tasks only with evidence. Stop and summarise.
