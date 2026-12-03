# Design: Buku Resep

## Data and backend
- `data/seed/recipes.json`: `steps_id` / `steps_en` added by the idempotent one-off
  `scripts/add_recipe_steps.py` (keeps CRLF and column alignment).
- `backend/app/db/seed.py`: `Catalog.recipe_steps` (id -> steps). Steps are display text; the Engine
  (`engine/`) is untouched and never reads them.
- `GET /recipes` adds `ingredient_ids` (line order, first occurrence) and the two step lists.
  `commodity_ids` stays sorted for existing callers.

## Demo bundle (`scripts/make_demo_bundle.py`)
- `send(..., allow_missing_price=True)` stores an Engine 409 whose `detail.code` is `missing_price`
  with `status: 409`; any other non-200 still fails the build.
- Delta + swaps for every recipe (favourites first); explain only for priced deltas.
- One-slot detail costs (portions 1..20) for every recipe (`/schedule/cost` never 409s; unpriced
  lines come back with `cost: null`).
- One extra `/dishes/ranking` over all recipe ids in `GET /recipes` order: the grid data. Ranking
  already returns `cost_now`, `delta_rupiah` and `unpriced[].commodity_ids`, so the grid needs one
  request and no frontend arithmetic.
- `lib/api.ts` `fromBundle`: status 409 -> `MissingPriceApiError`; other non-200 -> `OfflineMiss`.

## Frontend
- `Dapur.tsx`: tab from `?tab=` (`resep` default); `?day=` seeds the selected day of Jadwal. Tabs are
  buttons with `role=tab` that update the URL with `replace`.
- `DapurResep.tsx` (new): grid. `recipeBook.ts` (new, pure): joins `GET /recipes` and the ranking
  answer into card models `{kind: "cost", costNow, delta} | {kind: "missing", commodityIds} |
  {kind: "pending"}`. Lookup only, no arithmetic.
- `RecipeCard`: whole card is a `Link`; `DishImage` with the new `placeholderLabel` prop renders
  "Foto menyusul" inside PlaceholderArt.
- `DeltaChip` (in `components/money.tsx`): arrow + `formatRupiah(value, "magnitude")`, dash for 0.
- `DetailHidangan.tsx` restructured to the ResepDetail layout. `DishIngredients.tsx` split into the
  hook `useDishLines` plus `DishCostCard` and `DishLines`; `DishIngredients` stays as the composed
  component for existing tests.
- `ResepSteps.tsx` (new): numbered step cards. `ModeMasak.tsx` (new): route
  `/app/hidangan/:recipeId/masak`, step index in `?step=` (1-based) so back/forward work.
- `TambahJadwalSheet.tsx` (new): dialog with focus trap like `DishPickerSheet`. Writes the draft via
  `activeScheduleStore().update(s => setSlot(...))` (same rule as `DayView.choose`), then
  `navigate("/app/dapur?tab=jadwal&day=<date>")`. In demo the week is `weekOf(DEMO_TODAY)`; single-slot
  fills and swaps of that week are in the bundle, so one change works offline.
- `App.tsx`: `/app/minggu` -> `<Navigate to="/app/dapur?tab=jadwal" replace />`; new masak route.
  `Minggu.tsx` stays (no deletions); its tests render the component directly.

## Copy
New keys under `resep.*`, `masak.*`, `jadwalSheet.*` in both dictionaries. `detail.owned.label`
becomes "Ada" / "Have it" (aria "Ada: {name}") to match the design; stock-confirm copy follows.

## Testing
- Backend: steps shape/no-digits, ingredient order, Telur Balado exact steps; every recipe has a
  bundled delta + swaps (200 or 409 missing_price); grid ranking covers all recipes.
- Vitest: `DapurResep.test.tsx`, `ResepDetail.test.tsx`, `ModeMasak.test.tsx`,
  `TambahJadwal.test.tsx`, api offline-409 test; updated Dapur/Minggu/screens/audit/link tests.
- e2e (written, not run): `buku-resep.spec.ts`, smoke update.

# Batch B design notes

- `components/ui.tsx`: `Card`, `Tabs`, `StatCard`, `SectionTitle`. `Dapur` uses `Tabs` with
  `idPrefix="dapur"`, so ids stay `dapur-tab-<id>` / `dapur-panel-<id>`.
- `app/todayMeals.ts`: `useTodayMeals(profile)` returns loading / error / empty / ready and the meals
  of today (Saved_Schedule or plan). `Beranda` hero and `TodayMenu` both call it (React Query dedupes).
  `useDishRanking(profile, enabled)` gained an `enabled` flag so the saved-schedule path does not fetch
  the plan or the ranking.
- Pick mode: `SlotCard` empty state links to `?tab=resep&pick=<date>:<meal>`; `Dapur` parses it with
  `pickFromParam`; `DapurResep` renders cards as buttons and writes the draft with `setSlot`, then
  navigates to `?tab=jadwal&day=<date>`. "Ganti menu" still opens `DishPickerSheet`.
- `lib/proportion.ts` (only `lib` unwraps money): `impactWidths`, `segmentWidths`, `barWhole`. Layout
  ratios only, no figure is derived from them. `lib/coolingOff.ts` gained `waitProgress`.
- `BulanIni` swap card reuses the Rencana rules (`swaps.ts`, `decisionCard.ts`); it replaces the two
  money cards, which stay on Uang.
- `MetricCards`: `CookingBudgetCard` is the envelope card (peach and a swap link when short),
  `HouseholdCard` carries the bar and the legend.
