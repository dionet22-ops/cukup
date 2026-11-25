# Design: Cukup Engine

## Overview
A pure-Python domain package (`backend/app/engine/`) wrapped by a thin FastAPI layer. Data lives in versioned JSON seeds and price snapshots loaded into SQLite at startup. The explainer is a separate package that consumes engine output.

```
data/prices/*.json ──import──► SQLite (snapshots) ──► PriceResolver ─┐
data/seed/*.json  ──load────► SQLite (commodities, recipes, swaps) ──┤
                                                                     ▼
  engine: money → units → costing → delta → swaps → planner → shopping → market → budget
                                                                     │ facts (frozen dataclasses)
                                       explain: Template | LLM ──► NumberGuard ──► text
                                                                     │
                                         api/ routers (validate, serialize) ──► React PWA
```

## Modules

| Module | Responsibility | Key functions |
|---|---|---|
| `money.py` | `Rupiah` alias, `div_round_half_up`, validation | `div_round_half_up(n, d) -> int` = `(2n + d) // (2d)` for `n ≥ 0, d > 0` |
| `units.py` | Base units, reference sizes | `REFERENCE_SIZE = {"g": 1000, "ml": 1000, "pcs": 1}` |
| `prices.py` | Priority resolution with source tags, staleness flag | `resolve(commodity_id, household, province, period) -> ResolvedPrice` |
| `costing.py` | Line and recipe cost, household scaling | `line_cost`, `recipe_cost(recipe, household, resolver)` |
| `delta.py` | Period comparison and drivers | `compare(recipe, household, p_prev, p_now) -> CostDelta` |
| `swaps.py` | Apply curated rules, savings | `evaluate(recipe, rule, ...) -> SwapResult` |
| `planner.py` | Baseline + greedy change application | `plan(request) -> MonthPlan` |
| `shopping.py` | Aggregate weekly quantities and costs | `shopping_list(week_slots, staples, household, resolver) -> ShoppingList` |
| `market.py` | Price movers and plan impact for Radar Pasar | `market_movers(snapshot_prev, snapshot_now, recipes, plan) -> MarketMovers` |
| `budget.py` | Envelopes, Breathing Room, hours-of-work, budget impact | `budget_impact(plan_total, food_envelope) -> BudgetImpact` |

## Data model

```text
Commodity(id: str, name_id: str, name_en: str, base_unit: "g"|"ml"|"pcs", category: str)
PriceSnapshot(id: str, province: str, period: "YYYY-MM", source: str, imported_at: datetime)
  # id = '<province>:<YYYY-MM>:<first 8 hex of sha256 of canonical JSON content>'
PricePoint(snapshot_id, commodity_id, price_per_ref_unit: int, source_tag)
ReferencePrice(commodity_id, price_per_ref_unit: int, basis_note: str, as_of: "YYYY-MM")
  # loaded from data/seed/reference_prices.json; stale if as_of < (period - 3 months)
UserPriceOverride(household_id, commodity_id, period, price_per_ref_unit: int)
Recipe(id: str, name_id, name_en, servings_ref: int = 1, tags: [str], protein_tag: "animal"|"plant"|"none",
       lines: [RecipeLine(commodity_id, qty_base: int)])                 # quantities per 1 adult portion
SwapRule(id, from_commodity, to_commodity, ratio_permille: int, applies_to_tags: [str], flavor_note_id, flavor_note_en)
Household(id, adults: int, children: int, child_factor_permille: int = 500, province: str)
StapleSetting(commodity_id = "beras_medium", qty_base_per_portion_per_day: int)
DemoHousehold(province, adults, children, child_factor_permille, food_budget: int,
              favorite_recipe_ids: [str], demo_snapshot_prev: str, demo_snapshot_now: str)
  # stored in data/seed/demo_household.json
```

## Algorithms

### Line and recipe cost

```
portion_factor_permille = adults * 1000 + children * child_factor_permille
line_cost = div_round_half_up(price_per_ref_unit * qty_base * portion_factor_permille,
                              REFERENCE_SIZE[unit] * 1000)
recipe_cost = Σ line_cost          # rounding per line ⇒ totals reconcile with displayed lines
```

**Worked example** (1 adult, 0 children; `portion_factor_permille = 1000`):

| Ingredient | qty_base | price_per_ref_unit (Rp/kg) | REFERENCE_SIZE | line_cost |
|---|---|---|---|---|
| Cabai rawit 10 g | 10 | 103 500 | 1000 | `div_round_half_up(103500 × 10 × 1000, 1000 × 1000)` = `div_round_half_up(1 035 000 000, 1 000 000)` = **1 035** |
| Bawang merah 30 g | 30 | 42 000 | 1000 | `div_round_half_up(42000 × 30 × 1000, 1 000 000)` = `div_round_half_up(1 260 000 000, 1 000 000)` = **1 260** |
| **Recipe cost** | | | | **2 295** |

For 2 adults + 2 children (`child_factor_permille = 500`): `portion_factor_permille = 3000`.
Cabai line = `div_round_half_up(103500 × 10 × 3000, 1 000 000)` = `div_round_half_up(3 105 000 000, 1 000 000)` = **3 105** = exactly 3 × 1035 ✓
> ⚠ The ×N scale-up is exact only when the 1-adult numerator is divisible by the denominator. When it is not (half-integer numerator), applying `portion_factor_permille` inside the single `div_round_half_up` call may differ from N × (1-adult result) by 1 Rp per line. This is correct. Tests must compute expectations with the household factor inside the formula, not by scaling 1-adult results.

Note: a 1 g quantity at a low unit price can round to 0 Rp. This is correct integer arithmetic, not an error. The monotonicity property (P3) ensures cost only grows as quantity, price, or portion factor increase.

### Delta and drivers
`contribution_i = line_cost_now_i − line_cost_prev_i`; `Σ contribution_i = cost_now − cost_prev` holds exactly because costs are sums of the same rounded lines. Change in basis points = `div_round_half_up(|Δ| * 10000, cost_prev)` with sign applied; undefined when `cost_prev == 0`.

### Swaps
A rule replaces every line with `from_commodity` in recipes having any tag in `applies_to_tags`; new qty = `div_round_half_up(qty * ratio_permille, 1000)`. Savings = `before − after`. Only `savings > 0` is surfaced. Rules are curated data (an LLM may help draft them offline, but a human approves them before they enter `swap_rules.json`).

### Planner (deterministic greedy, prefix-monotone)
1. **Baseline:** `slots = days × slots_per_day`; fill by rotating favorites sorted by `id`, respecting `max_per_week`; staples cost added per day.
2. If `baseline_total ≤ budget` → return baseline, `changes = []`.
3. **Candidate actions** computed once from the baseline:
   - `ingredient_swap(recipe, rule)`: disruption = **1**, savings = per-occurrence savings × occurrences in baseline.
   - `dish_replace(slot, cheaper_favorite_or_tagged_alternative)`: disruption = **2**, must keep the protein quota and weekly cap.
4. **Only candidates with savings > 0 are included.**
5. Sort actions by `(-savings_per_disruption, disruption, action_id)` where:
   - `savings_per_disruption = div_round_half_up(savings * 1000, disruption)`
   - `action_id = '<kind>:<recipe_id>:<rule_id or slot_index>'` (lexicographic, stable across runs)
6. Apply actions sequentially, skipping any that conflict with an already-applied action, until `total ≤ budget`.
7. If actions are exhausted: `feasible = false`, `shortfall = total − budget`.

Because the action order is fixed and only the stopping point depends on budget, a higher budget yields a prefix of the lower budget's change list (Requirement 7.9).

### Shopping list
1. Collect all recipe lines from the 7-day slot list plus daily staple quantities.
2. Group by `commodity_id`, summing `qty_base` values.
3. For each commodity compute `line_cost = div_round_half_up(price_per_ref_unit * total_qty * portion_factor_permille, REFERENCE_SIZE[unit] * 1000)`.
4. `shopping_total = Σ line_cost` (sum of rounded lines; reconciles exactly with displayed lines).

### Market movers (Radar Pasar)
1. Collect all commodity ids used in the household's favorite recipes.
2. For each commodity present in both snapshots: compute `Δprice = price_now − price_prev`; compute `impact = Δprice × total_occurrences_in_plan × qty_base / REFERENCE_SIZE` (using `div_round_half_up`).
3. Sort by `abs(impact)` descending, then `commodity_id` ascending.
4. Commodities missing from either snapshot appear in `missing_in`, not in the main list.

### Budget impact
```
remaining = food_envelope - plan_total      # may be negative
over_by   = max(0, plan_total - food_envelope)
```
Both computed by `budget.py`; no money arithmetic in routers.

### Price snapshot ID
`price_snapshot_id = f"{province}:{period}:{sha256(canonical_json)[:8]}"`
where `canonical_json` is the snapshot serialized with sorted keys and no extra whitespace. Deterministic across all Python versions that produce the same JSON bytes.

### Explainer number guard
1. Extract numbers from LLM text using these patterns (applied in order):
   - `Rp\s?[\d.,]+rb` → parse digits before `rb`, multiply by 1 000
   - `Rp\s?[\d.,]+\s?juta` → parse digits before `juta`, multiply by 1 000 000
   - `Rp\s?[\d.]+` → strip `Rp` and `.` thousand-separators, parse integer
   - `[\d,]+\s?juta` → parse, multiply by 1 000 000
   - `[\d]+K` → multiply by 1 000
   - `[\d]+[,.][\d]+%` → parse as float, convert to basis points (round half-up)
   - `[\d]+%` → multiply by 100 (basis points)
   - Bare integers
   - **Ranges** `A–B` or `A-B`: extract and check both endpoints independently.
   - Any match containing Indonesian word-form numerals (e.g., `ribu` as part of a spelled-out phrase, `empat`, `puluh`, `ratus`, `juta` in word context) → **reject entire response**, fall back to template.
2. Normalize to `int` (rupiah or basis points).
3. Allowed set = all integers and basis-point values present in `facts` plus counting numbers 0–31 tied to facts (days, slot counts, etc.).
4. Any extracted number not in the allowed set → reject → `TemplateExplainer`.

## API (FastAPI, prefix `/api/v1`)
| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `/prices` | `province, period` | resolved prices + sources + `price_snapshot_id` |
| POST | `/dishes/cost` | `household, recipe_ids, province, period` | costs per dish |
| POST | `/dishes/{id}/delta` | `household, province, period_prev, period_now` | `CostDelta` with drivers |
| POST | `/swaps/evaluate` | `household, recipe_id, province, period` | positive-saving swaps |
| POST | `/plan` | `PlanRequest` | `MonthPlan` |
| POST | `/plan/shopping-list` | `{week_start_day, plan_id, household, province, period}` | `ShoppingList` |
| POST | `/market/movers` | `{household_id, snapshot_prev_id, snapshot_now_id, plan_id}` | `MarketMovers` |
| POST | `/budget/impact` | `{plan_total, food_envelope}` | `BudgetImpact` |
| POST | `/explain` | `{kind, facts}` | `{text, provider}` |

All money fields are integers, every money response carries `currency`, `province`, `period`, `price_snapshot_id`.

## Error handling
- Validation errors (negative values, unit mismatch, unknown ids) → `EngineValidationError` → HTTP 422 with field path.
- Missing price → `MissingPriceError(commodity_ids)` → HTTP 409 with list, frontend prompts "enter your market price".
- Explainer provider failure or guard rejection → silently fall back to template; log reason (without PII).

## Testing strategy
Unit tests for worked examples (including a hand-checked fixture using the demo household's pinned snapshots). Hypothesis properties:

| # | Property | Req |
|---|---|---|
| P1 | `div_round_half_up` error ≤ ½ and result ≥ 0 | 1.2 |
| P2 | Recipe cost == Σ line costs | 1.3, 4.1 |
| P3 | Line cost is monotone non-decreasing in qty_base, price_per_ref_unit, and portion_factor_permille | 4.4 |
| P4 | Σ contributions == cost_now − cost_prev | 5.2 |
| P5 | Swap savings == before − after; surfaced swaps have savings > 0 | 6.2, 6.3 |
| P6 | Feasible plan ⇒ total ≤ budget, all slots filled, weekly cap and protein quota respected | 7.3, 7.6 |
| P7 | Baseline ≤ budget ⇒ zero changes | 7.2 |
| P8 | Higher budget ⇒ changes are a prefix | 7.9 |
| P9 | Identical input ⇒ byte-identical JSON | 9.1 |
| P10 | Template explanation always passes guard; injected foreign number always fails | 8.2 |
| P11 | Price resolution respects priority and never returns zero for missing | 3.2, 3.4 |
| P12 | Shopping list total == Σ line costs | 11.3 |
| P13 | Market movers sorted by abs(impact) desc then commodity_id asc | 12.3 |
| P14 | budget_impact: remaining + over_by consistent with plan_total and food_envelope | 9.1 |

## Open questions
- LLM provider for `LLMExplainer` (Bedrock vs. Anthropic API vs. other): decide by week 2; template works meanwhile.
- data.go.id license/terms and latest available month; PIHPS export terms.
- Which recipe ingredients lack official prices (expected: asam jawa, labu siam, kacang panjang) → reference estimates needed.

---

## Change log 2026-11-14

Changes applied following the spec review (decisions by Dion + Claude):

1. **Req 11 added — Weekly shopping list.** New module `shopping.py`. Aggregates quantities per commodity across a week of slots and staples, costs via the same `div_round_half_up` line-cost formula, total reconciles with lines. API endpoint `POST /plan/shopping-list` added. Property P12 added.

2. **Planner tie-breaking fully specified (Req 7.3–7.5).** Disruption values defined (ingredient swap = 1, dish replace = 2). Total ordering key defined as `(-savings_per_disruption, disruption, action_id)` where `savings_per_disruption = div_round_half_up(savings * 1000, disruption)` and `action_id = '<kind>:<recipe_id>:<rule_id or slot_index>'`. Zero-savings candidates explicitly excluded (Req 7.5).

3. **Req 12 added — Market movers (Radar Pasar).** New module `market.py`. Commodities used in household favorites, change between two snapshots in rupiah and basis points, rupiah impact on the current month plan, sorted by absolute impact then commodity id. API endpoint `POST /market/movers` added. Property P13 added.

4. **Reference estimate schema defined (Req 3.5–3.6).** `data/seed/reference_prices.json` fields specified: `commodity_id`, `price_per_ref_unit`, `basis_note`, `as_of`. Staleness flag raised when `as_of` is older than 3 months before the requested period; UI must show staleness badge. `ReferencePrice` dataclass updated.

5. **Portion-factor worked example added (Req 4, design section).** No 1-rupiah minimum imposed. Worked example table added to design showing exact arithmetic for a 1-adult and a 2-adult+2-child household. P3 restated as monotonicity in qty_base, price, and portion_factor (not a minimum floor).

6. **Zero-savings planner candidates excluded explicitly (Req 7.5).** Mirrors the existing swap filter in Req 6.3. Prevents the planner from looping on no-progress actions.

7. **`price_snapshot_id` derivation rule defined (Req 3.1).** Format: `'<province>:<YYYY-MM>:<first 8 hex of sha256 of canonical JSON content>'`. Added to both data model and algorithms sections.

8. **Number-guard normalization rules enumerated (Req 8.3).** Full pattern list added: Rp formats, `rb`/`ribu`, `juta`, `K`, percent to basis points, ranges (each end checked independently). Spelled-out word-form numerals cause full rejection and template fallback.

9. **`budget_impact` engine function specified (Req 10.1, `budget.py`).** `budget_impact(plan_total, food_envelope)` returns `remaining` and `over_by`. Routers pass through; no money arithmetic outside engine. API endpoint `POST /budget/impact` added. Property P14 added.

10. **Req 13 added — Deterministic demo fixture.** `data/seed/demo_household.json` with Sari persona and two pinned `price_snapshot_id` fields. Product-level percentages ("sayur asam +38%") are illustrative; authoritative values come from the engine running on the pinned data. `DemoHousehold` dataclass added to data model.

---

## Change log 2026-11-24 (tasks 10-16)

1. **Shopping list review.** `shopping.py` matched the design. Added validation (unknown recipe id, non-positive `days_in_week` raise `EngineValidationError`) and hand-checked tests (week of telur balado = Rp 34.583).
2. **Market movers signature.** `market_movers` takes two `PriceResolver`s plus snapshot ids instead of raw snapshots, so reference estimates and user overrides resolve the same way as in costing. `impact = cost_now - cost_prev` on the plan's slot recipes (each rounded once per period). Ingredient swaps applied by the planner are not reflected. Commodities without a price in a period go to `missing` with `missing_in` of `prev`/`now`.
3. **Stateless plan.** There is no `plan_id`. `/plan/shopping-list` and `/market/movers` take the same `PlanIn` body and recompute the plan, which is deterministic. No SQLite layer yet: `db/seed.py` reads the JSON seeds and verifies each snapshot id against its content.
4. **Budget stubs.** `breathing_room` and `hours_of_work` in `budget.py` raise `NotImplementedError` until the dompet and tunda specs exist.
5. **Determinism.** `engine/serialize.py` gives canonical JSON (sorted keys, no whitespace, floats rejected). All API responses use it.
6. **Explainer.** Guard follows the pattern list; counting numbers 0-31 and every int in facts (and its absolute value) are allowed. English number words (hundred, thousand, million) are also rejected. Rupiah uses dot separators in both languages. `LLMExplainer` takes an injected client; no vendor SDK.
7. **Seed data.** `daun_salam` removed from `sambal_goreng_ayam` and `sayur_lodeh` because it has no verified price (2 g, negligible). Demo favorites reduced to the five dishes whose ingredients are all priced; tumis_kangkung, tempe_orek and semur_daging need `kecap_manis`. `demo_snapshot_prev/now` now carry the full hashed ids (Req 13.2).
8. **Demo numbers (authoritative, Req 13.4).** For 2 adults + 2 children, Oct to Nov 2026: telur balado +6,08%, sambal goreng ayam +2,62%, sayur asam +1,93%, sayur lodeh +0,17%, ayam goreng bumbu kuning -0,33%. The pitch figure "sayur asam +38%" is not reproduced by the pinned data. Baseline plan (30 days x 2 slots, rice 150 g/day) is Rp 1.391.358, under the Rp 3.000.000 budget, so the demo budget needs no changes.

---

## Change log 2026-11-24 (dapur-app task 3)

- **Req 7.8 amended.** `MonthPlan` now carries `baseline_total` (plan cost before any change) so clients never add savings back to a total. Invariant: `total == baseline_total - sum(change.savings)`; a baseline within budget gives `total == baseline_total` and no changes (property P15).
- `AppliedChange` gained optional structured fields (`recipe_id`, `from_commodity`, `to_commodity`, `rule_id`, `slot_index`, `replacement_recipe_id`) so the UI can build descriptions from names instead of parsing `action_id`.
- The planner `budget` is the household's "lauk & sayur" envelope (dishes and staples), not the total food budget. Demo: Rp1.300.000 against a Rp1.391.358 baseline, which needs one change (ayam goreng bumbu kuning: ayam to tempe, saving Rp148.956, total Rp1.242.402).
