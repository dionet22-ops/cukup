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
