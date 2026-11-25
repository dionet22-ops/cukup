# Design: Dapur App

## Overview
A static PWA in `frontend/` talks to the FastAPI backend through one typed client (`lib/api.ts`). The backend computes every number. The frontend parses integers into opaque types, formats them, and renders them in the order received. The same client can answer from a pre-generated demo bundle, so the demo works offline.

```
React screens (microapps/*, app/onboarding)
        │  hooks (TanStack Query)           i18n (id/en)       local store (profile, swaps, wishlist)
        ▼
lib/api.ts ── zod schemas ──► opaque Rupiah / Bps / Minutes ──► lib/format.ts ──► <MoneyText/> <PercentText/>
        │
        ├── live:    fetch /api/v1/*  (Vite proxy → http://127.0.0.1:8000 in dev)
        └── offline: demo bundle lookup (public/demo-bundle/index.json + files)
```

## Tooling and decisions

| Topic | Decision | Why |
|---|---|---|
| Runtime | Node ≥ 20.19, npm | Vite 7 and Tailwind v4 requirement. Task 1 checks it first and stops if missing. |
| Build | Vite + React 19 + TypeScript (strict) + Tailwind v4 (`@tailwindcss/vite`) | Steering `tech.md`. |
| PWA | `vite-plugin-pwa` (Workbox `generateSW`, `registerType: 'prompt'`) | Installable, precache shell and demo bundle. |
| Routing | `react-router` v7 (library mode, `BrowserRouter`) | Simple, works with SW `navigateFallback`. |
| Server state | `@tanstack/react-query` | Cache, retry, "last good data" while offline (Req 13.6). |
| Validation | `zod` | Rejects non-integer money, builds opaque types at the parse boundary (Req 2.1, 2.6). |
| Local state | Small store on `useSyncExternalStore` + `localStorage` | Profile, accepted/skipped swaps, wishlist, language. No extra dependency. |
| i18n | Own `t(key, params)` with `i18n/id.json` and `i18n/en.json`, no library | Two languages, no plurals engine needed. |
| Unit tests | Vitest + Testing Library + `@testing-library/user-event` | |
| E2E | Playwright (Chromium, device 390×844) + `@axe-core/playwright` | Req 15. |
| Lint | ESLint (typescript-eslint, react-hooks, jsx-a11y) + `tsc --noEmit` | `npm run lint`. |
| Dev proxy | `server.proxy['/api'] → http://127.0.0.1:8000` (also for `vite preview`) | No CORS code in the backend. |

On this machine always call `npm.cmd` and `npx.cmd`: PowerShell blocks `npm.ps1`. Playwright browsers are a large download (`npx.cmd playwright install chromium`). The task tells Dion to run it.

## Folder layout (follows `structure.md`)

```
frontend/
  index.html  package.json  vite.config.ts  tsconfig*.json  eslint.config.js
  playwright.config.ts  vitest.config.ts
  public/  icons/ (original, generated)   demo-bundle/ (generated: index.json + *.json)
  e2e/     demo.spec.ts  fixtures.ts
  src/
    main.tsx  App.tsx  routes.tsx
    app/          shell, BottomNav, onboarding/, settings (language, reset, offline indicator)
    microapps/
      dapur/      BulanIni, DishDetail, SwapCard, PlanView, ShoppingList
      radar/      RadarPasar
      dompet/     BreathingRoom
      tunda/      TundaDulu
    components/   MoneyText, PercentText, HoursText, SourceBadge, EngineLabel, AuditFooter,
                  Card, ErrorState, EmptyState, MissingPriceSheet, LangToggle, Skeleton
    lib/          api.ts, schemas.ts, money.ts, format.ts, canonical.ts, offline.ts, storage.ts
    state/        profile.ts, swaps.ts, wishlist.ts, language.ts
    i18n/         id.json  en.json  index.ts
    test/         fixtures (copied from demo bundle), setup.ts
```

Each micro-app talks to the backend only through `lib/api.ts` (rule from `structure.md`).

## Money handling in the frontend

```ts
// lib/money.ts
declare const brand: unique symbol;
export interface Rupiah  { readonly [brand]: 'rupiah'; readonly _v: number }
export interface Bps     { readonly [brand]: 'bps';    readonly _v: number }
export interface Minutes { readonly [brand]: 'min';    readonly _v: number }
export const rupiahFromApi = (n: number): Rupiah => { if (!Number.isSafeInteger(n)) throw … ; return { _v: n } as Rupiah }
```
- The only functions that read `_v` are in `lib/format.ts` and `lib/money.ts`. A `// @ts-expect-error` type test proves `rupiah + rupiah`, `rupiah * 2` and `Math.max(rupiah)` do not compile.
- `schemas.ts` defines `zRupiah`, `zBps`, `zMinutes` as `z.number().int().transform(...)`. Every response schema uses them for money fields, so a float or string fails parsing and the screen shows the error state.
- `formatRupiah(r)`: integer digit grouping with `.` (no `toLocaleString` on computed values; `Intl` is used only to group the integer already received, and a unit test pins the output for `0`, `999`, `1000`, `1391358`). `formatBps(b, lang)`: `whole = abs / 100`, `frac = abs % 100` as integers, same rule as `explain/numfmt.py`. `formatHours(m)`: whole hours from `minutes_total` as returned (`hours_rounded` is an API field, not derived).
- No sorting by money in components. Lists keep API order.
- ESLint `no-restricted-syntax` forbids `Math.*`, `parseFloat`, `toFixed` in `src/microapps` and `src/components` except `lib/`.

## Local state (device only)

| Key | Shape | Notes |
|---|---|---|
| `cukup.profile.v1` | `{province, adults, children, childFactorPermille, foodBudget, laukSayurEnvelope, favoriteRecipeIds[], income?: {low, high}, installments?: {low, high}, workHoursPerMonth?, overrides: Record<commodityId, number>}` | Plain integers typed by the user. Sent to the API as input. Never combined by the frontend. |
| `cukup.swaps.v1` | `{accepted: {recipeId, ruleId}[], skipped: {recipeId, ruleId, period}[]}` | |
| `cukup.wishlist.v1` | `{id, name, price, createdAt}[]` | `createdAt` is an ISO date. Countdown is date arithmetic, not money. |
| `cukup.lang.v1` | `"id" \| "en"` | |

The `Profile` holds raw user input (integers) as numbers because the user typed them. Opaque types apply to values received from the API.

Fixed planner settings (days 30, slots per day 2, max per week 3, rice 150 g per portion per day) come from the demo household file (decision 2). Typed households use the same request defaults in `lib/api.ts` for days, slots and max per week; these are settings, not money.

## Screens and routes

| Route | Screen | Calls |
|---|---|---|
| `/mulai` | Onboarding (5 steps) | `GET /recipes`, `GET /demo/household`, `GET /commodities` |
| `/` | Bulan ini | `POST /dishes/ranking` |
| `/hidangan/:id` | Dish detail + swaps | `POST /dishes/{id}/delta`, `POST /swaps/evaluate`, `POST /swaps/monthly-impact`, `POST /market/movers`, `POST /explain` |
| `/rencana` | Month plan + shopping list | `POST /plan`, `POST /plan/shopping-list` |
| `/dompet` | Breathing Room | `POST /plan` (before and after), `POST /dompet/breathing-room` |
| `/radar` | Radar Pasar | `POST /market/movers` |
| `/tunda` | Tunda Dulu | `POST /tunda/hours-of-work` |
| `/pengaturan` | Language, reset, offline status | none |

Bottom navigation (thumb reach): Bulan ini · Rencana · Dompet · Radar · Tunda. Settings in the header.

### Screen behavior
- **Onboarding**: one question per screen, progress dots, Back/Next in the bottom thumb zone. Step 3 validates `laukSayurEnvelope ≤ foodBudget` by comparing two typed integers (a comparison, not money math). Step 4 shows a gallery of recipe cards (original illustration per dish, generated assets). Unpriced dishes show a small "perlu harga" tag. Step 5 can be skipped.
- **Bulan ini**: ranked list from `/dishes/ranking`. Each row: name, cost per family meal now, change (rupiah and %), arrow icon plus text ("naik"/"turun"/"tetap"). Unpriced dishes under "Perlu harga bahan" with the `MissingPriceSheet`.
- **Dish detail**: header with cost now, change; driver list; badges; explanation block with provider tag; swap cards below; audit footer.
- **Swap card**: from → to, flavor note, cost before/after per meal, monthly impact, optional market change of the swapped-in ingredient (joined from movers by `commodity_id`). Buttons: *Tukar* (accept), *Lewati* (skip).
- **Plan**: summary card (before, after, envelope, number of changes, feasible/shortfall), change list, slot list grouped by week, "Belanja minggu ini" with week picker. A note says the plan covers lauk, sayur and staples.
- **Dompet**: Breathing Room card (before and after plan), envelope breakdown, conservative label for ranges.
- **Radar**: header with the compared periods, rows from movers, total impact, "Belum ada harga" section.
- **Tunda**: add item (name, price), list with hours (from API), countdown, after day 7 two buttons.

## Backend additions

### 1. Planner output (`engine/planner.py`, spec Req 7.8)
```python
@dataclass(frozen=True)
class AppliedChange:   # new optional fields, defaults None
    action_id; kind; savings; disruption; description_id; description_en
    recipe_id: str | None = None
    from_commodity: str | None = None
    to_commodity: str | None = None
    rule_id: str | None = None
    slot_index: int | None = None
    replacement_recipe_id: str | None = None

@dataclass(frozen=True)
class MonthPlan:       # new field
    ...; baseline_total: Rupiah
```
Invariant P15: `total == baseline_total − Σ change.savings`; feasible baseline ⇒ `total == baseline_total` and no changes. `plan` API response already serializes the dataclass, so new fields appear automatically. This amends engine spec Req 7.8; a change-log entry is appended to `cukup-engine/design.md`.

### 2. `engine/dompet.py`
```python
@dataclass(frozen=True) class Envelope: id: str; amount: Rupiah
@dataclass(frozen=True) class BreathingRoom:
    income: Rupiah; fixed_installments: Rupiah
    envelopes: tuple[Envelope, ...]; envelopes_total: Rupiah
    remaining: int       # income − fixed_installments − envelopes_total, signed
    over_by: Rupiah      # max(0, −remaining)
    basis: str           # "exact" | "conservative"

def breathing_room(income, fixed_installments, envelopes, basis="exact") -> BreathingRoom
def food_envelopes(food_budget, lauk_sayur_envelope, lauk_sayur_spend) -> tuple[Envelope, ...]
    # ("lauk_sayur", lauk_sayur_spend), ("makan_lainnya", food_budget − lauk_sayur_envelope)
    # EngineValidationError if lauk_sayur_envelope > food_budget
def breathing_room_from_ranges(income_low, income_high, installments_low, installments_high, envelopes) -> BreathingRoom
    # conservative: income_low and installments_high; basis = "exact" if both ranges are single values
```
Envelope ids unique, amounts non-negative ints, ids sorted in the result for determinism.

Why the split: the plan covers dishes and staples (`lauk_sayur`). Everything else food-related is `makan_lainnya`, fixed at the part of the food budget outside the lauk & sayur envelope. Breathing Room "before" uses `lauk_sayur_spend = baseline_total`, "after" uses `plan.total`.

Endpoint `POST /api/v1/dompet/breathing-room`:
```json
{ "income_low": 20000000, "income_high": 20000000,
  "installments_low": 4000000, "installments_high": 4000000,
  "food_budget": 3000000, "lauk_sayur_envelope": 1300000, "lauk_sayur_spend": 1242402 }
```
→ `{ "currency": "IDR", "breathing_room": { ... } }`.

### 3. `engine/tunda.py`
```python
@dataclass(frozen=True)
class HoursOfWork: price; monthly_income; work_hours_per_month; minutes: int; hours_rounded: int

def hours_of_work(price, monthly_income, work_hours_per_month) -> HoursOfWork
    # minutes = div_round_half_up(price * work_hours_per_month * 60, monthly_income)
    # hours_rounded = div_round_half_up(minutes, 60)
    # monthly_income > 0; 1 <= work_hours_per_month <= 744; price >= 0
```
Endpoint `POST /api/v1/tunda/hours-of-work` takes `{monthly_income, work_hours_per_month, items: [{id, price}]}` and returns results in request order, so the wishlist needs one call.
Properties: P16 monotone non-decreasing in price, non-increasing in income; `price == income ⇒ minutes == work_hours*60`; `price == 0 ⇒ 0`.

### 4. Dish ranking (`engine/delta.py` + route)
`rank_deltas(deltas: tuple[CostDelta, ...]) -> tuple[CostDelta, ...]` orders by `delta_bps` descending (undefined last), ties by `recipe_id`. `POST /api/v1/dishes/ranking` takes household, `recipe_ids`, `province`, `period_prev`, `period_now`, `user_overrides` and returns `{ranked: [{recipe_id, name_id, name_en, cost_prev, cost_now, delta_rupiah, delta_bps, top_driver_commodity_id}], unpriced: [{recipe_id, name_id, name_en, commodity_ids}] }` plus the usual meta. A missing price puts the dish in `unpriced`; the request does not fail. Property P17: result is a permutation of the input and satisfies the ordering.

### 5. Swap monthly impact (`engine/swaps.py` + route)
`monthly_impact(savings_per_meal: Rupiah, occurrences: int) -> Rupiah` (`savings_per_meal * occurrences`, both non-negative). `POST /api/v1/swaps/monthly-impact` takes `{plan: PlanIn, recipe_id, rule_id}`, recomputes the plan, counts slots using `recipe_id`, evaluates the rule, returns `{savings_per_meal, occurrences, monthly_savings}`. Property P18: `monthly_savings == savings_per_meal * occurrences`, zero occurrences ⇒ 0.

### 6. Commodities
`GET /api/v1/commodities` returns `{commodities: [{id, name_id, name_en, base_unit}]}` sorted by id.

### 7. Separate planner budget and demo fixture
`PlanIn.budget` keeps its name and now documents "lauk & sayur envelope". `data/seed/demo_household.json` gains:
```json
"food_budget": 3000000,
"lauk_sayur_envelope": 1300000,
"income": {"low": 20000000, "high": 20000000},
"fixed_installments": {"low": 4000000, "high": 4000000},
"work_hours_per_month": 173,
"plan": {"days": 30, "slots_per_day": 2, "max_per_week": 3,
         "staples": [{"commodity_id": "beras_medium_1", "qty_base_per_portion_per_day": 150}]}
```
Values come from the persona in `product.md` (fictional). `food_budget` stays Rp3.000.000. Existing tests that read `food_budget` as the planner budget are updated.

### 8. `budget.py` stubs
`breathing_room` and `hours_of_work` stubs are deleted. `budget_impact` stays (used by the plan summary).

## Offline demo bundle

`scripts/make_demo_bundle.py` runs the FastAPI app in-process (TestClient), sends the fixed list of demo requests, and writes `frontend/public/demo-bundle/`:
- `index.json`: `{ "<METHOD> <path> <canonical-json-body>": "<file>.json" }`
- one file per response (canonical JSON bytes, unchanged).

`lib/canonical.ts` builds the lookup key with the same rule as the backend (sorted keys, no whitespace, integers only). The script writes the request bodies next to the keys (`index.json` entries include `request`), and a Vitest test checks that `canonical.ts` reproduces every key from its request body.

Request set (demo household): recipes, demo household, commodities, ranking, delta for each favorite, explain for the telur balado delta (id and en), swaps for telur balado, monthly impact for the accepted swap, plan (baseline and demo envelope), shopping list week 0, movers, breathing room before and after, hours of work for the demo wishlist item.

Mode selection in `lib/api.ts`:
1. `VITE_OFFLINE_DEMO=1` → bundle only.
2. Otherwise live; on network error (not on 4xx/5xx) → bundle lookup; a hit sets `offlineMode`, a miss throws `OfflineMiss` (UI: "Perlu koneksi untuk data ini").

The service worker precaches the app shell and the demo bundle. API calls are not cached by the SW; React Query keeps the last good result.

## Error handling

| Case | Behavior |
|---|---|
| 409 `missing_price` | `MissingPriceSheet` lists `commodity_ids` with names, asks for a price per kg/litre/piece, saves it in `profile.overrides`, refetches. The line is badged `yours`. |
| 422 (FastAPI list or engine message) | Show message next to the field when `loc` names one, else a form-level message. |
| Network error | Retry button; last good data stays, marked "tersimpan". |
| Parse failure (non-integer money) | `ErrorState` with a generic message; the bad payload is never rendered. |
| `OfflineMiss` | "Perlu koneksi" message. |

## i18n and copy
Keys are flat per screen (`bulanIni.title`, `plan.shortfall`). Interpolation only receives already formatted strings. A script `npm run lint:copy` fails on banned words (case-insensitive, word boundary): `boros`, `irit`, `hemat`, `wasteful`, `frugal`, `cheapskate`. Preferred terms: *cukup*, *tukar pintar*, *ruang napas*. Direction words: *naik*, *turun*, *tetap*.

## Accessibility and design
- Palette: warm neutrals with a deep green primary; contrast ≥ 4.5:1 for body text, ≥ 3:1 for large text and UI; tokens defined in Tailwind `@theme`.
- Direction is always shown by icon shape plus text.
- Minimum 44×44 px targets, 16 px base font (no iOS zoom on inputs), numeric inputs use `inputmode="numeric"`.
- `prefers-reduced-motion` disables transitions.
- Every icon button has an `aria-label` from i18n; focus ring visible.
- Icons and dish illustrations are original SVG, produced in this repo.

## Testing strategy

| Layer | Tests |
|---|---|
| Backend engine | Unit + Hypothesis for planner invariant P15, dompet, tunda (P16), ranking (P17), monthly impact (P18). |
| Backend API | Tests for each new endpoint: 200 shape, determinism, 422, 409 where relevant. |
| Frontend unit | `format.ts` (rupiah, bps, hours, both languages), opaque-type compile test, `canonical.ts`, store, i18n banned words, zod schemas against real API fixtures. |
| Frontend component | Onboarding validation, MoneyText/EngineLabel/SourceBadge, MissingPriceSheet, swap accept/skip, Tunda countdown. |
| E2E | Playwright smoke on the offline demo build (default) and live variant (`E2E_LIVE=1`). Assertions compare screen text to `formatX(bundle value)` using the production formatter. axe check per screen. |
| Hooks | Existing Engine Guard runs backend tests. A new frontend hook is not added in this spec. |

Test commands (Dion runs servers; agent runs only non-server commands):
- Backend: `python scripts/hooks/engine_guard.py [tests/unit/test_x.py]`
- Frontend: `npm run lint`, `npm run test` (Vitest), `npm run build`
- E2E: Playwright never starts servers (`reuseExistingServer`, no `webServer` start). Offline variant: Dion runs `jalankan-frontend.cmd demo` (builds with `VITE_OFFLINE_DEMO=1` and serves on port 4173), then `npm run e2e`. Live variant: Dion also runs `jalankan-backend.cmd` and `jalankan-frontend.cmd` (dev, port 5173), then `E2E_LIVE=1 npm run e2e`.

## Demo path and video script mapping

| Video scene | App source | Placeholder / figure |
|---|---|---|
| 1 | Text cards (not the app). Shallot, curly chili and rice price changes | `make_video_values.py` reads the two pinned snapshot files and uses the engine's basis-point rule (bawang merah 1757, cabai merah keriting 1228, beras medium 1 542). Salary +0% is the pitch premise, not an engine value |
| 3 | Onboarding with demo household | 5 favorites (decision 5) |
| 4 | Bulan ini, telur balado detail | `{telur_balado_delta_pct}` = `delta_bps` of telur balado (608 bps → 6,08%) |
| 5 | Swap card, large red chili −13,96% from movers | `{swap_saving}` = `monthly_savings` of the accepted swap |
| 6 | Plan view, Dompet | `{plan_total_before}` = `baseline_total`, `{plan_total_after}` = `total`, `{n_changes}` = `len(changes)` |
| 7 | Radar, Tunda | `{hours}` = `hours_rounded` for the demo wishlist item |

Script text with "fourteen percent" for chili matches −13,96% only after rounding. The generated values file records exact figures, and `VIDEO_NOTES.md` lists every difference.

## Risks
- Node and Playwright browsers may be missing on this machine (task 1 stops early).
- The demo plan selects a chicken-to-tempe swap (planner has no protein share yet). Accepted for the demo: tempe is a plant protein.
- Without a verified `kecap_manis` price the demo has 5 dishes, not 8 (decision 5).
- Offline mode only covers the demo household inputs.

---

## Change log 2026-11-24 (tasks 9 to 18)

1. **`GET /recipes` lists `commodity_ids`** per recipe so the onboarding gallery can mark dishes that need a price (Req 3.8) by intersecting with `GET /prices` `missing`. Read-only API addition.
2. **Badge fix in the API.** `_badges` skipped engine dataclasses, so shopping-list lines and market movers had no `badge`/`badge_now`. It now converts dataclasses first. Found by the frontend schema tests against the demo bundle.
3. **Periods.** The frontend takes `period_prev`/`period_now` from the demo household's pinned snapshot ids (`<province>:<YYYY-MM>:<hash>`), because no endpoint lists available periods yet. Every profile uses those two periods.
4. **Offline bundle keys** include `user_overrides: {}` in every dish/plan request so live and offline bodies are byte-identical. The bundle test in the backend suite fails when the committed bundle is stale.
5. **Shopping list and swaps (open, task 21).** `POST /plan/shopping-list` costs the original recipe lines, so an applied ingredient swap (ayam to tempe) does not change the list. Decide in task 21 whether the engine should cost swapped lines.
6. **Demo wishlist item** for the offline Tunda screen: `{id: "demo-stroller", price: 3500000}` (fictional, typed by the demo user). Task 24 must send the same body for offline mode to match.
7. **Shell commands.** Use `npm.cmd`/`npx.cmd`. In `cmd /c` chains, use `cmd /v:on` with `!ERRORLEVEL!`; `%ERRORLEVEL%` expands at parse time and always prints 0.
