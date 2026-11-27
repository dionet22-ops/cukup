# Design Document: polish-v2

## Overview

polish-v2 fixes ten findings from the external review (`docs/feedback/2026-11-26-gpt/`), starting
with three P0 number-integrity bugs (C01, C02, C03), then layout/content (C04-C06), then
language/sources (C07-C09), then the landing site and demo isolation (C10, A11). Source brief:
`docs/spec-prompts/polish-v2.md`. Requirements are approved (`.kiro/specs/polish-v2/requirements.md`).

### Findings from the existing code that shape this design

These were read before writing this design and they change what the requirements imply.

| Finding | File(s) | Implication |
|---|---|---|
| `ShoppingLine` has no family-scaled quantity field; `total_qty_base` is the one-adult-portion quantity, while `cost` already multiplies by `portion_factor_permille`. | `backend/app/engine/shopping.py` | C02 is real: `Minggu.tsx` renders `line.total_qty_base` next to `line.cost`, which uses different bases. Fix is an additive field on `ShoppingLine`, not a rewrite of the costing formula (it is already correct). |
| `/budget/impact` (`Cooking_Budget_Balance`) and `/dompet/breathing-room` (`Household_Balance`) are two distinct engine calls with distinct dataclasses (`BudgetImpact.remaining` vs `BreathingRoom.remaining`). `BulanIni.tsx` renders the *breathing room* remaining in a tile labelled `bulan.envelope`, whose i18n string is "Amplop lauk & sayur" — the cooking-budget label attached to the household value. | `backend/app/engine/budget.py`, `backend/app/engine/dompet.py`, `frontend/src/microapps/dapur/BulanIni.tsx`, `frontend/src/i18n/id.json` | C01 is a frontend wiring/label bug, not an engine bug: the engine already computes two distinct correct values. The fix calls `/budget/impact` for the cooking-budget card and keeps `/dompet/breathing-room` for the household card, with distinct labels. |
| `Rencana.tsx` already keeps `swapsStore` (accept/decline/undo) separate from the plan query; `shownTotal` already branches on local accept state rather than mutating `data`. `Dompet.tsx` renders `change.description_id`/`description_en` for `kind === "replace"`, which is the planner's own `f"Ganti slot {slot.slot_index}: ..."` string. | `frontend/src/microapps/dapur/Rencana.tsx`, `frontend/src/state/swaps.ts`, `frontend/src/microapps/dompet/Dompet.tsx`, `backend/app/engine/planner.py` | C03's "preview changes the plan" risk is mostly contained already (the plan query is never written to); the concrete bug is `Dompet_Screen` showing raw `"Ganti slot N"` strings and `Rencana`'s accepted-state total reading `data.plan.total`, which is the *planner's own* greedy-applied total, not a total recomputed from the user's specific accepted/declined choices — those two can diverge once more than one swap exists. The fix introduces one computed "active plan version" derived from `swapsStore` decisions, consumed identically by Rencana, Minggu, Dompet, and Bulan ini. |
| `profileStore` and `swapsStore` both key off fixed localStorage keys (`cukup.profile.v1`, `cukup.swaps.v1`) via `createStore`. There is one physical storage namespace; nothing currently separates a "demo" profile from a "real" one — `profileFromDemo` just writes into the same store the onboarding flow writes into. | `frontend/src/state/store.ts`, `frontend/src/state/profile.ts`, `frontend/src/lib/storage.ts` | Demo isolation (A11) needs a second storage namespace (prefix), not a flag on the existing one, so that a real `Personal_Profile` is structurally untouched when the demo loads. |
| `i18n/index.ts` has `nameOf(lang, item)` reading `name_id`/`name_en` already seeded on every recipe/commodity row from the catalogue; there is no runtime fallback when a name is absent, and `recipes.json`'s `telur_balado.name_en` is "Spicy Scrambled Egg", not the bilingual form the brief requires. | `frontend/src/i18n/index.ts`, `data/seed/recipes.json` | C07's Telur Balado and fallback-name requirements are a one-line seed data change plus one small pure helper, not a new i18n framework. |
| `scripts/make_demo_bundle.py` already enumerates exactly the request shapes the frontend sends (including swap-id variants per week); it already fails loudly (`RuntimeError`) on any non-200. | `scripts/make_demo_bundle.py` | Adding `qty_family_base` to `ShoppingLine` only requires regenerating the bundle, not changing the generator's request matrix. |
| `TabBar`/`Shell.tsx` already renders exactly four tabs (Dapur, Pasar, Uang, Tunda) in that order and already uses `IconGear` (not a sun icon) for Settings. | `frontend/src/app/Shell.tsx`, `frontend/src/components/bento/TabBar.tsx` | Requirement 6.11, 7.10 are already satisfied; this design only needs a regression test, no code change. |
| `banned.ts` already blocks "hemat"/"boros"/"irit"; the brief's Requirement 7.6 carves out one approved exception ("Potensi hemat") for Potential_Savings copy. | `frontend/src/i18n/banned.ts` | The allow-list needs a scoped exception (by i18n key, not a blanket unban), verified by `copy.test.ts`. |

## Architecture

```mermaid
flowchart LR
    subgraph Engine["backend/app/engine (pure, no I/O)"]
        shopping[shopping.py: qty_family_base]
        budget[budget.py: Cooking_Budget_Balance]
        dompet[dompet.py: Household_Balance]
        planner[planner.py: AppliedChange]
        delta[delta.py: CostDelta / drivers]
    end

    subgraph API["backend/app/api"]
        routes[routes.py]
        schemas[schemas.py]
    end

    subgraph Scripts
        bundle[scripts/make_demo_bundle.py]
    end

    subgraph Frontend["frontend/src"]
        apiClient[lib/api.ts]
        activePlan[state/activePlan.ts — NEW]
        demoSlot[state/profile.ts + storage namespace — CHANGED]
        screens["microapps/dapur/{BulanIni,Rencana,Minggu}.tsx\nmicroapps/dompet/Dompet.tsx"]
        landing[landing/*]
    end

    Engine --> routes --> apiClient
    bundle --> Engine
    bundle --> API
    apiClient --> activePlan --> screens
    demoSlot --> activePlan
    bundle -. generates .-> publicBundle[frontend/public/demo-bundle/]
    publicBundle --> apiClient
    landing --> apiClient
```

Execution order (matches the hard rule "reproduce before fixing" and the dependency chain):
1. Engine change (`shopping.py` — `qty_family_base`) with a failing reproduction test first (C02).
2. Frontend label/field audit and fix for money cards (C01) — no engine change needed.
3. Frontend active-plan/decision state model (C03), built once and reused by Rencana, Minggu,
   Dompet, Bulan ini.
4. API/schema change for the new shopping field; demo bundle regeneration.
5. Remaining screens (C04-C10), demo isolation, visual tokens, landing.
6. Playwright smoke update, final verification, Hackathon_Log entry.

### Active-plan state model (C03)

```mermaid
stateDiagram-v2
    [*] --> Suggested
    Suggested --> Accepted: Terima perubahan
    Accepted --> Suggested: Batalkan
    Suggested --> Declined: Tolak
    Declined --> Suggested: Batalkan (restore)
    Accepted --> Accepted: Terima perubahan (idempotent, same action_id)
    note right of Accepted
      swapsStore.accepted gains {recipeId, ruleId}.
      derivePlanView() recomputes Qty_Family_Base-aware
      shopping lines and the plan total actually implied
      by the accepted set — not the planner's own greedy total.
    end note
```

This reuses the existing `swapsStore` (`frontend/src/state/swaps.ts`) as the single source of
truth for Decisions; no new persisted store is introduced for decisions. What is new is a derived,
memoized **active plan view** (`deriveActivePlan`) that every screen reads instead of each screen
independently branching on `swaps.accepted`/`swaps.skipped` against the raw `/plan` response. This
closes the gap identified above (planner's greedy total vs. the user's actual accepted subset).

## Components and Interfaces

### Backend

#### `engine/shopping.py` (changed)

`ShoppingLine` gains one field. No change to the costing formula — `cost` is already computed from
the portion-scaled quantity; the fix is to *also return* that scaled quantity instead of only the
unscaled `total_qty_base`.

```python
@dataclass(frozen=True)
class ShoppingLine:
    commodity_id: str
    total_qty_base: int        # unchanged: one-adult-portion quantity (Req 1.4)
    qty_family_base: int       # NEW: div_round_half_up(total_qty_base * portion_factor_permille, 1000)
    price_per_ref_unit: int
    cost: Rupiah                # unchanged formula, now visibly reconciles with qty_family_base
    source_tag: str
    is_stale: bool
```

`qty_family_base` is computed once per line, from the same `portion_factor_permille` already in
scope, with the same `div_round_half_up` helper already imported. No new public function; one new
field assignment inside the existing loop in `shopping_list()`.

Reproduction test (written first, must fail against current code): a Hypothesis/unit test builds a
line with `total_qty_base=140`, `price_per_ref_unit=99_200` (kg basis), `portion_factor_permille=3000`,
asserts `qty_family_base == 420` and `cost == 41_664`, and asserts that *displaying*
`total_qty_base` next to `cost` (what `Minggu.tsx` does today) would show `140 g` for a Rp41.664
line — i.e. the test encodes the bug (mismatched basis) before encoding the fix.

#### `engine/budget.py`, `engine/dompet.py` (unchanged)

No code change. `BudgetImpact` (Cooking_Budget_Balance) and `BreathingRoom` (Household_Balance)
already compute distinct, correct values from distinct inputs. C01's fix is entirely in the API
response shape clarity and the frontend consumption (see below) — but to make the two cards
impossible to confuse at the type level, the API layer labels each response explicitly rather than
relying on route name alone.

#### `api/routes.py`, `api/schemas.py` (small, additive changes)

- `ShoppingRequest`/`plan/shopping-list` response: no schema change needed beyond the new
  `qty_family_base` field flowing through `to_plain`/`canonical_json` automatically (frozen
  dataclasses serialize their fields generically; see `serialize.py`).
- `/budget/impact` and `/dompet/breathing-room` responses already carry `"currency": "IDR"`; add a
  constant `"metric"` discriminator key (`"cooking_budget_balance"` / `"household_balance"`) to each
  response body in `routes.py` so the frontend's metric table (below) can assert the right field is
  read at the type level, and so a future screen cannot silently swap them. This is additive and
  does not change any money value.

```python
@router.post("/budget/impact")
def budget_impact_route(req: BudgetRequest) -> Response:
    return _json({"currency": "IDR", "metric": "cooking_budget_balance", "impact": budget_impact(req.plan_total, req.food_envelope)})

@router.post("/dompet/breathing-room")
def dompet_breathing_room(req: BreathingRoomRequest) -> Response:
    ...
    return _json({"currency": "IDR", "metric": "household_balance", "breathing_room": result})
```

No other route changes. `_PlanBundle`, `_meta`, `_badges` are unchanged.

### Scripts

#### `scripts/make_demo_bundle.py` (no structural change)

The generator already replays the frontend's exact request matrix (per-week shopping list with
`accepted_swaps` omitted / `[]` / full plan swap ids). Adding `qty_family_base` to `ShoppingLine`
requires only running the script again (`uv run --project backend python scripts/make_demo_bundle.py`)
so `frontend/public/demo-bundle/*.json` contain the new field; the test suite enforces this via a
byte-diff check (Requirement 14.4), covered below in Error Handling / Testing Strategy.

### Frontend

New and changed files (paths relative to `frontend/src/`):

| File | Status | Purpose |
|---|---|---|
| `lib/schemas.ts` | changed | Add `qty_family_base: int` to the shopping-line schema; add `metric` literal to budget-impact/breathing-room schemas. |
| `lib/metrics.ts` | **new** | The C01 metric-definition table: `{id, labelKey, scopeKey, field, source: "budget_impact" | "breathing_room"}[]`. One source of truth consumed by `BulanIni.tsx` and `Dompet.tsx` so the same card can never read the wrong field. |
| `lib/moneyCard.ts` | **new** | Pure helpers: `shortfallDisplay(remaining: number): {amount: number; isShortfall: boolean}` (Requirement 2.6) and `isSuggestionExcluded` guard used by both money screens (Requirement 2.8). |
| `state/activePlan.ts` | **new** | `deriveActivePlan(planResponse, shoppingResponsesByWeek, swapChoices)` — pure function returning one `ActivePlanView` consumed identically by Rencana, Minggu, Dompet, Bulan ini. Wraps `acceptSwap`/`undoAccept`/`skipSwap`/`restoreSwap` (existing, unchanged) plus the dependent-decision recompute rule (Requirement 3.6). |
| `state/demoSlot.ts` | **new** | Second storage namespace (`cukup.demo.*` prefix) with its own `createStore` instances for profile/swaps/wishlist/overrides while in demo mode; `isDemoActive` store; `enterDemo()` / `exitDemo()`. |
| `lib/displayName.ts` | **new** | `displayNameOrFallback(item, lang)`: pure fallback-name formatter (Requirement 7.11) plus a dev-console warning side effect gated behind `import.meta.env.DEV`. |
| `lib/minggu.ts` | **new** | `formatMealLabel(date, mealTime, lang)` and `isChanged(activeRecipeId, baselineRecipeId)` pure helpers for Requirement 9.1-9.6. |
| `lib/driverSelection.ts` | **new** | `topDrivers(drivers, n)` pure top-N-by-magnitude selector (Requirement 6.4). |
| `microapps/dapur/BulanIni.tsx` | changed | Reorders content per Requirement 6.1, calls `/budget/impact` for the cooking-budget card (was only calling breathing-room), uses `metrics.ts` labels, uses `topDrivers`. |
| `microapps/dapur/Rencana.tsx` | changed | Reads `deriveActivePlan`; Decision_Card content (Requirement 4); budget bar with marker+label (4.9); disables CTA when a required fact is missing (4.12). |
| `microapps/dapur/Minggu.tsx` | changed | Renders `qty_family_base` (not `total_qty_base`); meal labels via `lib/minggu.ts`; "diubah" marker. |
| `microapps/dompet/Dompet.tsx` | changed | Per-dish summary (not raw `"Ganti slot N"`); reads `Cooking_Budget_Balance` and `Household_Balance` from `metrics.ts`, never the same field twice. |
| `landing/*` | changed | English-only copy audit, four supporting cards in the required order, trust strip text, demo isolation entry point. |
| `app/Settings.tsx` | changed | Delete-data action states which storage (Personal_Profile vs Demo_Slot) will be cleared (Requirement 11.8). |
| `i18n/id.json`, `en.json` | changed | New/changed keys for metric labels, shortfall wording, Decision_Card copy, "kamu" audit, "Potensi hemat" exception. |
| `i18n/banned.ts` | changed | Scoped allow-list: `"hemat"` permitted only inside the two approved keys. |
| `data/seed/recipes.json` | changed | `telur_balado.name_en` → `"Telur Balado — eggs in chili sauce"`. |

## Data Models

### Engine (changed)

`ShoppingLine` (see above) is the only engine dataclass change. `ShoppingList.total` is unchanged
(`sum(line.cost for line in lines)`) and still reconciles exactly — `qty_family_base` does not
participate in the total, it is a display-only derived quantity stored once per line instead of
recomputed by the frontend.

No other engine dataclass changes. `AppliedChange`, `MonthPlan`, `BudgetImpact`, `BreathingRoom`,
`CostDelta`, `MarketMovers` are unchanged.

### API (additive)

- `POST /plan/shopping-list` → `shopping_list.lines[].qty_family_base` (new field, always present).
- `POST /budget/impact` → `{"currency": "IDR", "metric": "cooking_budget_balance", "impact": {...}}`.
- `POST /dompet/breathing-room` → adds `"metric": "household_balance"` alongside existing `breathing_room`.

All other request/response shapes are unchanged. Every money-bearing response still carries
`currency`, `province`, `period`, `price_snapshot_id` where applicable (project rule, enforced by
existing tests).

### Frontend state

```mermaid
classDiagram
    class Profile {
      +version: 1
      +province: string
      +adults, children, childFactorPermille: int
      +foodBudget, laukSayurEnvelope: int
      +favoriteRecipeIds: string[]
      +income, installments: Range|null
      +overrides: Record~string, int~
    }
    class SwapChoices {
      +accepted: {recipeId, ruleId}[]
      +skipped: {recipeId, ruleId, period}[]
    }
    class ActivePlanView {
      +planVersion: string
      +slots: SlotAssignment[]
      +totalForDisplay: Rupiah
      +shoppingByWeek: Map~number, ShoppingList~
      +dependentDecisionsDropped: {recipeId, ruleId}[]
    }
    class DemoSlotState {
      +active: boolean
      +profile: Profile|null
      +swaps: SwapChoices
    }
    Profile --> ActivePlanView : input
    SwapChoices --> ActivePlanView : input
    DemoSlotState --> Profile : holds its own copy, separate storage key
```

- **Personal_Profile storage**: `cukup.profile.v1`, `cukup.swaps.v1`, `cukup.wishlist.v1`, `cukup.overrides.v1` (existing keys, unchanged shape except the `qty_family_base` field flowing through responses, not storage).
- **Demo_Slot storage (new)**: `cukup.demo.profile.v1`, `cukup.demo.swaps.v1`, `cukup.demo.wishlist.v1` — same schemas, separate `createStore` instances, separate `STORAGE_PREFIX` sub-namespace. `demoSlot.ts` exposes `useActiveProfile()` / `useActiveSwaps()` that read from whichever namespace is active; screens are changed to call these instead of `useProfile()`/`useSwaps()` directly (a thin wrapper, not a rewrite of every screen's data access pattern).
- **`ActivePlanView`** is never persisted; it is derived on every render from `Profile` + `SwapChoices` + the `/plan` and `/plan/shopping-list` query results already fetched by React Query (whose cache is itself keyed by `planBody(profile)`, so switching Demo_Slot vs Personal_Profile naturally gets separate cache entries).

### Metric definitions table (C01)

| Card | Label (id) | Scope | Period | Engine field | API call |
|---|---|---|---|---|---|
| Cooking budget remaining/over | "Amplop lauk & sayur" | Cooking_Budget only (lauk & sayur envelope; rice included per `plan.staples`) | `period` (current plan month) | `BudgetImpact.remaining` / `.over_by` | `POST /budget/impact` |
| Household remaining after recorded items | "Sisa setelah pos yang dicatat" | Whole household (income − installments − all envelopes) | `period` (current plan month) | `BreathingRoom.remaining` / `.over_by` | `POST /dompet/breathing-room` |

This table lives in code as `lib/metrics.ts` so `BulanIni.tsx` and `Dompet.tsx` import the same
object instead of each hand-rolling a label string next to a differently-sourced value (the root
cause of C01).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Reflection applied before finalizing this list: the quantity-model requirements (1.1, 1.2, 1.4) are
one property (Property 1) because 1.2's cost formula and 1.4's unscaled-retention are both facets
of the same `ShoppingLine` construction; 1.6/1.7 are the formal Hypothesis restatement of 1.1/1.2/1.3
and are folded into Properties 1-2 rather than duplicated. The accept/undo round-trip (3.13) and the
idempotent-N-accepts property (3.14) are kept separate because one is a round-trip and the other is
idempotence over a different input shape (sequence length vs. repetition count), and collapsing them
would hide a property pattern the design intentionally test both.

### Property 1: Shopping line quantity and cost share one portion-scaled basis

*For any* non-negative `total_qty_base`, non-negative `portion_factor_permille`, and positive
`price_per_ref_unit`/`reference_size`, `qty_family_base == div_round_half_up(total_qty_base * portion_factor_permille, 1000)` and `cost == div_round_half_up(qty_family_base * price_per_ref_unit, reference_size)` for every `ShoppingLine` the engine returns, and `total_qty_base` in the output equals the input (unscaled).

**Validates: Requirements 1.1, 1.2, 1.4, 1.6**

### Property 2: Shopping list total equals the sum of its line costs exactly

*For any* set of week slots, staples, swap rules and accepted-swap subset accepted by `shopping_list`, `shopping_list(...).total == sum(line.cost for line in lines)` with a difference of exactly 0 rupiah, for every valid combination.

**Validates: Requirements 1.3, 1.7**

### Property 3: Shortfall display never carries a minus sign

*For any* signed integer `remaining` (Cooking_Budget_Balance.remaining or Household_Balance.remaining), `shortfallDisplay(remaining)` returns `isShortfall = remaining < 0` and `amount = Math.abs(remaining)`, and the rendered string built from `amount` never contains a `-` character, regardless of how negative `remaining` is.

**Validates: Requirements 2.6**

### Property 4: An unaccepted Suggestion never changes either balance

*For any* Cooking_Budget_Balance and Household_Balance computed from a baseline plan, and *for any* Suggestion with any Potential_Savings value, recomputing both balances with the Suggestion present but not accepted yields the same two values as without the Suggestion.

**Validates: Requirements 2.8**

### Property 5: Suggestion_Preview is a no-op on the Active_Plan

*For any* Active_Plan state and *for any* Suggestion derived from it, opening and closing Suggestion_Preview (without accepting) leaves the Active_Plan, every per-week shopping list, and the Dompet values byte-for-byte equal to their values before the preview opened.

**Validates: Requirements 3.1**

### Property 6: Reject is a no-op on the Active_Plan

*For any* Active_Plan state and *for any* Suggestion, rejecting it leaves the Active_Plan slots, shopping lists and Dompet values unchanged, and records the Decision as rejected.

**Validates: Requirements 3.4**

### Property 7: Accept then undo restores the prior Active_Plan

*For any* Active_Plan state and *for any* Suggestion not yet decided, `deriveActivePlan` after accept-then-undo of that Suggestion equals `deriveActivePlan` before the accept, for every field screens read (slots, shopping lines, totals).

**Validates: Requirements 3.5, 3.13**

### Property 8: Repeated accept is idempotent

*For any* Active_Plan state and *for any* Suggestion, applying the accept action `N` times for `N` from 1 to 10 produces an Active_Plan and a Potential_Savings count equal to applying it once.

**Validates: Requirements 3.8, 3.14**

### Property 9: Reload reproduces the same Active_Plan from recorded Decisions

*For any* sequence of accept/reject/undo Decisions applied to `swapsStore`, serializing that store to storage and reloading it (simulating app reload/navigation) yields a `deriveActivePlan` result equal to the one before serialization, for every rupiah value on every screen that reads it.

**Validates: Requirements 3.7**

### Property 10: Decision_Card primary action is enabled iff every required fact is present

*For any* record of Decision_Card facts (meal count, meal period, Potential_Savings, Active_Plan total, remaining gap), each independently present or missing, "Terima perubahan" is enabled if and only if all five facts are present, and is disabled whenever at least one is missing.

**Validates: Requirements 4.12**

### Property 11: Top-2 drivers are the two largest by absolute magnitude

*For any* list of Engine-computed cost drivers (each with a signed rupiah `contribution`), `topDrivers(drivers, 2)` returns the (at most two) drivers whose absolute contribution is greater than or equal to every driver not returned, preserving the Engine's tie-break order, and returns every driver available when fewer than two exist.

**Validates: Requirements 6.4**

### Property 12: Missing Display_Name falls back to a deterministic, readable name

*For any* data key string (snake_case or kebab-case identifier), `displayNameOrFallback` for an item with no `name_id`/`name_en` for the active language returns a string with separators replaced by spaces and each word capitalized, and returns the original Display_Name unchanged whenever one is present.

**Validates: Requirements 7.11**

### Property 13: Meal label formatting is deterministic across the whole plan month

*For any* valid plan-month day index and meal-slot index, `formatMealLabel` returns a label containing the weekday abbreviation, the day of month, the month abbreviation and the meal time name in the fixed order "Sen 2 Nov · makan siang", for every day from 1 through the last day of that month, with no two distinct (day, slot) inputs producing the same label text collision that would make two different meals indistinguishable.

**Validates: Requirements 9.1, 9.3**

### Property 14: The "diubah" marker is shown iff the active dish differs from baseline

*For any* pair of (baseline recipe id, active recipe id) for the same meal slot, `isChanged` returns `true` if and only if the two ids differ.

**Validates: Requirements 9.5, 9.6**

### Property 15: Demo_Slot actions never alter Personal_Profile storage

*For any* sequence of 0 to 50 actions drawn from {enterDemo, accept a demo swap, reject a demo swap, undo a demo swap, add a demo wishlist item, exitDemo}, the Personal_Profile storage contents (`cukup.profile.v1`, `cukup.swaps.v1`, `cukup.wishlist.v1`, `cukup.overrides.v1`) after the sequence equal their contents before the sequence.

**Validates: Requirements 11.3, 11.4, 11.5, 11.7, 11.11**

## Error Handling

| Condition | Behavior | Requirement |
|---|---|---|
| `qty_family_base`/`total_qty_base` input invalid (negative `portion_factor_permille` or `total_qty_base`) | Engine raises `EngineValidationError` naming the field; API surfaces HTTP 422; no partial shopping list is returned. | 1.12 |
| Shopping total differs from the sum of dish costs for the same period (rounding/scope) | `Minggu_Screen` shows a note naming the cause (per-line rounding, scope difference, or both) with the rupiah difference, computed from already-fetched Engine responses — no new money is computed client-side. | 1.11 |
| Accept/reject/undo request fails (network or 4xx/5xx) | `deriveActivePlan` keeps the previous `ActivePlanView`; the screen shows an error with retry; the success message is not shown; `swapsStore` is not mutated until the request (if any) succeeds — for pure client-side transitions (accept/reject/undo are local state only in the current code, no network call), "failure" means a dependent Engine refetch (e.g. recomputed shopping list) failing, in which case the prior successfully-fetched `ActivePlanView` is kept. | 3.9 |
| Engine value required by Decision_Card is missing/fails to load | Card shows "tidak tersedia" in place of that value, disables "Terima perubahan", shows no locally computed substitute. | 4.12 |
| Local price override has missing/invalid unit or non-positive price | Rejected with a field-level error; previously saved price is unchanged. | 8.7 |
| Engine fails to recompute after an override save/reset | Previous computed values are kept; error shown; retry offered. | 8.11 |
| AI explainer fails, times out (5s) or device is offline | Engine numbers already fetched remain visible; explainer text is omitted; no blocking dialog. | 6.13 |
| Device offline, no cached value | Message that the data needs a connection; no money value shown; loading state capped at 1s. | 13.5 |
| Demo bundle missing/fails to load (landing) | Supporting cards show a placeholder with no figures and a message; headline and CTAs stay visible. | 10.11 |
| Writing to Demo_Slot fails | Error shown; Personal_Profile storage untouched; user stays on the originating screen/demo. | 11.10 |
| Settings "delete data" | Dialog states which storage (Personal_Profile or Demo_Slot) will be deleted; deletion happens only after confirmation; cancel leaves all storage unchanged. | 11.8 |
| Demo bundle regeneration fails (build) | Build exits non-zero, names the failing step, leaves the committed bundle unchanged. | 14.8 |
| Hypothesis property test fails | The minimal falsifying example is shown before any fix is applied (hard rule). | 15.6 |

## Testing Strategy

**Dual approach.** Unit/example tests cover specific screens, copy, labels, and layout (C01, C04-C10,
demo UI chrome, landing composition) — these are UI/content concerns where 100 random inputs add no
value over 1-3 concrete fixtures. Property tests (Hypothesis on the backend, `fast-check` on the
frontend — both already project dependencies, no new library needed) cover the fifteen universal
properties above: the engine quantity/cost model, the balance/suggestion exclusion rule, the
active-plan state machine (preview/accept/reject/undo/idempotence/reload), Decision_Card enablement,
driver selection, display-name fallback, meal-label formatting, the "diubah" marker, and demo-slot
isolation.

- Backend: `uv run pytest -q` (unit) and `uv run pytest -q tests/property` (Hypothesis, ≥100
  examples per test via the existing `@given` + `settings(max_examples=100)` pattern used in
  `tests/property/test_shopping_property.py`). Each new Hypothesis test is tagged in its docstring:
  **Feature: polish-v2, Property N: <text>**.
- Frontend: `npx vitest run` for unit/example tests (existing pattern: `*.test.ts(x)` colocated with
  source) and `fast-check` `fc.assert(fc.property(...), { numRuns: 100 })` for Properties 3, 4, 7, 8,
  9, 10, 11, 12, 13, 14, 15, each tagged with the same comment convention.
- Coverage: `backend/app/engine/` line coverage must stay ≥95% (existing target); the new
  `qty_family_base` branch is covered by both the unit regression fixture (1.8) and Property 1/2.
- **First implementation step is a failing reproduction test** for each P0 finding before any fix
  code is written:
  1. C02 — a `tests/unit/test_shopping.py` case asserting the Rp41.664-for-140g symptom is visible
     today (i.e. asserting the *current* `ShoppingLine` has no `qty_family_base` field, or that
     `total_qty_base` alone cannot reconcile with `cost` under the documented formula), which fails
     once the fix lands and is then replaced by the Requirement-1.8 regression fixture asserting
     the *correct* 420 g / Rp41.664 pair.
  2. C01 — a `frontend/src/microapps/dapur/BulanIni.test.tsx` (or a new `moneyCard.test.ts`) case
     using a fictional fixture where Cooking_Budget_Balance and Household_Balance differ, asserting
     today's code shows the same value on both cards; replaced by an assertion that the two cards
     differ after the fix (Requirement 2.11). If this cannot be reproduced, the finding is logged
     "not reproduced" per Requirement 2.12, with the fixture, command, and observed output recorded
     in `docs/HACKATHON_LOG.md`.
  3. C03 — a `state/activePlan.test.ts` case opening a Suggestion_Preview and asserting (against
     today's code) whether the plan/shopping/Dompet values already stay constant; if they do not,
     the test fails pre-fix and is the basis for Property 5; if they already pass (per the "Findings
     from the existing code" note above that C03 is mostly already contained), the regression target
     becomes the concrete `Dompet.tsx` "Ganti slot N" string and the divergent-total scenario
     described above, logged accordingly per Requirement 3.15.
- E2E: Playwright `frontend/e2e/smoke.spec.ts` updated to the sequence in Requirement 15.1: landing
  → "Try the demo family" → Bulan ini → "Lihat perubahan" → "Terima perubahan" → Minggu Belanja tab
  shows a tempe line with its `qty_family_base` → "Batalkan" → 0 tempe lines and total restored to
  the pre-accept baseline. Runs only against Demo_Slot (Requirement 15.2); verified by asserting the
  demo badge is present and no Personal_Profile key is written during the run.
- Final verification command set (all required exit code 0): `uv run pytest -q`,
  `uv run ruff check .`, `uv run ruff format --check .`, `npm.cmd run lint`, `npx vitest run`,
  `npm.cmd run build`, `npm.cmd run build:demo`, `npx playwright test`. Any command not run is
  recorded with its exact invocation and the reason, per Requirement 15.4.
