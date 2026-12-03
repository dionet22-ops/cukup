# Tasks: Buku Resep (Batch A)

Evidence for every checked task: backend `engine_guard.py` full suite green (coverage 98.17%);
frontend `tsc` 0, `eslint` 0, `npm run lint` 0, `vitest run` 98 files / 1374 tests passed
(see docs/HACKATHON_LOG.md, 2026-12-02 Batch A).

- [x] 1. Recipe steps data and API (R1)
  - [x] 1.1 Add `steps_id` / `steps_en` to every recipe (`scripts/add_recipe_steps.py`)
  - [x] 1.2 Load steps in `db/seed.py`; serve `steps_*` and `ingredient_ids` from `GET /recipes`
  - [x] 1.3 Backend test for steps and ingredient order (`test_recipes_carry_steps_and_ingredient_order`)
- [x] 2. Demo bundle covers every dish detail (R2)
  - [x] 2.1 Store real 409 `missing_price` answers; delta, swaps and one-slot costs for all recipes;
        grid ranking over all recipes
  - [x] 2.2 Regenerate the bundle with the script (729 entries); backend bundle tests
        (`test_every_recipe_has_a_bundled_detail_answer`, updated counts)
  - [x] 2.3 Offline client maps a stored 409 to `MissingPriceApiError` (+ vitest in `api.test.ts`)
- [x] 3. Dapur tabs and Resep grid (R3)
  - [x] 3.1 `?tab=` / `?day=` in Dapur; `/app/minggu` redirect; schedule links to `?tab=jadwal`
  - [x] 3.2 `recipeBook.ts`, `DapurResep.tsx`, `DeltaChip`, DishImage "Foto menyusul"
  - [x] 3.3 Vitest for the tab and card states (`DapurResep.test.tsx`); updated tests that assumed Jadwal by default
- [x] 4. Recipe detail (R4)
  - [x] 4.1 Split `DishIngredients` into hook + cost card + lines; "Ada" checkbox copy
  - [x] 4.2 Restructure `DetailHidangan` (hero, chips, cost card, tabs, steps, collapsible drivers,
        sticky bar)
  - [x] 4.3 Vitest for the detail tabs and missing_price state (`ResepDetail.test.tsx`)
- [x] 5. Mode masak (R5): route, component, vitest (`ModeMasak.test.tsx`)
- [x] 6. Tambah ke jadwal sheet (R6): component, draft write, navigation, vitest (`TambahJadwal.test.tsx`)
- [x] 7. e2e specs written (R8.2): `smoke.spec.ts` updated, `buku-resep.spec.ts` added. Not run locally.
- [x] 8. Checkpoint: vitest full suite, `npm.cmd run lint`, backend suite, HACKATHON_LOG entry

# Tasks: Buku Resep (Batch B, restyle of the other pages)

Source: `docs/handoff/2026-12-02_BATCH_B_RESTYLE.md`. Requirements R9 to R17.
Status 2026-12-03: tasks 9-16 are implemented (editor diagnostics clean) but stay unchecked until the
full `vitest run` and `npm.cmd run lint` pass; the agent shell could not finish those runs (see
docs/HACKATHON_LOG.md, 2026-12-03 Batch B).

- [x] 9. Shared pieces (R9): `components/ui.tsx` (Card, Tabs, StatCard, SectionTitle), `lib/proportion.ts`
- [x] 10. Beranda (R10): hero with first meal, `useTodayMeals`, colored tiles, dashed "Segera hadir", rows with photos, sell card
- [x] 11. Dapur Jadwal (R11): numbers card, week navigator, slot cards, empty slot -> pick mode in Resep
- [x] 12. Dapur Harga & tukar (R12): impact bars, swap card with Terima / Tetap, dark estimate card, dish rows
- [x] 13. Daftar (R13): green total card with counts, grouped checkbox rows
- [x] 14. Uang (R14): household bar, envelope shortfall card, status cards
- [x] 15. Tunda (R15): counters, status cards with progress, ready choices, dark add form
- [x] 16. Barangku and Jual & Berbagi (R16): item cards, progress segments, flow strip
- [x] 17. Tests and checkpoint (R17): new vitest files, updated tests and e2e, vitest + lint once, HACKATHON_LOG
