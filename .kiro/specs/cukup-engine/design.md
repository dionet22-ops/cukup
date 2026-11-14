# Design: Cukup Engine

## Overview
A pure-Python domain package (`backend/app/engine/`) wrapped by a thin FastAPI layer. Data lives in versioned JSON seeds and price snapshots loaded into SQLite at startup. The explainer is a separate package that consumes engine output.

```
data/prices/*.json ──import──► SQLite (snapshots) ──► PriceResolver ─┐
data/seed/*.json  ──load────► SQLite (commodities, recipes, swaps) ──┤
                                                                     ▼
            engine: money → units → costing → delta → swaps → planner → budget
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
| `prices.py` | Priority resolution with source tags | `resolve(commodity_id, household, province, period) -> ResolvedPrice` |
| `costing.py` | Line and recipe cost, household scaling | `line_cost`, `recipe_cost(recipe, household, resolver)` |
| `delta.py` | Period comparison and drivers | `compare(recipe, household, p_prev, p_now) -> CostDelta` |
| `swaps.py` | Apply curated rules, savings | `evaluate(recipe, rule, ...) -> SwapResult` |
| `planner.py` | Baseline + greedy change application | `plan(request) -> MonthPlan` |
| `budget.py` | Envelopes, Breathing Room, hours-of-work (used by Dompet/Tunda specs) | stub in this spec |

## Data model

```text
Commodity(id: str, name_id: str, name_en: str, base_unit: "g"|"ml"|"pcs", category: str)
PriceSnapshot(id: str, province: str, period: "YYYY-MM", source: str, imported_at: datetime)
PricePoint(snapshot_id, commodity_id, price_per_ref_unit: int, source_tag)
ReferencePrice(commodity_id, price_per_ref_unit: int, note: str)        # seeded estimates
UserPriceOverride(household_id, commodity_id, period, price_per_ref_unit: int)
Recipe(id: str, name_id, name_en, servings_ref: int = 1, tags: [str], protein_tag: "animal"|"plant"|"none",
       lines: [RecipeLine(commodity_id, qty_base: int)])                 # quantities per 1 adult portion
SwapRule(id, from_commodity, to_commodity, ratio_permille: int, applies_to_tags: [str], flavor_note_id, flavor_note_en)
Household(id, adults: int, children: int, child_factor_permille: int = 500, province: str)
StapleSetting(commodity_id = "beras_medium", qty_base_per_portion_per_day: int)
```

## Algorithms

### Line and recipe cost
```
line_cost = div_round_half_up(price_per_ref_unit * qty_base_per_portion * portion_factor_permille,
                              REFERENCE_SIZE[unit] * 1000)
recipe_cost = Σ line_cost          # rounding per line ⇒ totals reconcile with displayed lines
portion_factor_permille = adults*1000 + children*child_factor_permille
```

### Delta and drivers
`contribution_i = line_cost_now_i − line_cost_prev_i`; `Σ contribution_i = cost_now − cost_prev` holds exactly because costs are sums of the same rounded lines. Change in basis points = `div_round_half_up(|Δ| * 10000, cost_prev)` with sign applied; undefined when `cost_prev == 0`.

### Swaps
A rule replaces every line with `from_commodity` in recipes having any tag in `applies_to_tags`; new qty = `div_round_half_up(qty * ratio_permille, 1000)`. Savings = `before − after`. Only `savings > 0` is surfaced. Rules are curated data (an LLM may help draft them offline, but a human approves them before they enter `swap_rules.json`).

### Planner (deterministic greedy, prefix-monotone)
1. **Baseline:** `slots = days × slots_per_day`; fill by rotating favorites sorted by `id`, respecting `max_per_week`; staples cost added per day.
2. If `baseline_total ≤ budget` → return baseline, `changes = []`.
3. **Candidate actions** computed once from the baseline:
   - `ingredient_swap(recipe, rule)`: disruption = 1, savings = per-occurrence savings × occurrences.
   - `dish_replace(slot, cheaper_favorite_or_tagged_alternative)`: disruption = 2, must keep the protein quota and weekly cap.
4. Sort actions by `(-savings_per_disruption, disruption, action_id)`; this order does **not** depend on the budget.
5. Apply actions sequentially, skipping any that conflict with an already-applied action, until `total ≤ budget`.
6. If actions are exhausted: `feasible = false`, `shortfall = total − budget`.

Because the action order is fixed and only the stopping point depends on budget, a higher budget yields a prefix of the lower budget's change list (Requirement 7.7).

### Explainer number guard
1. Extract numbers from text: patterns for `Rp 46.000`, `Rp46rb`, `46 ribu`, `1,9 juta`, `7%`, `7,4%`, plain integers.
2. Normalize to integers (rupiah) or basis points (percent).
3. Allowed set = all integers and basis-point values present in `facts` (plus small counting numbers 0–31 tied to facts such as days or counts).
4. Any extracted number not in the allowed set → reject → `TemplateExplainer`.

## API (FastAPI, prefix `/api/v1`)
| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `/prices` | `province, period` | resolved prices + sources + `price_snapshot_id` |
| POST | `/dishes/cost` | `household, recipe_ids, province, period` | costs per dish |
| POST | `/dishes/{id}/delta` | `household, province, period_prev, period_now` | `CostDelta` with drivers |
| POST | `/swaps/evaluate` | `household, recipe_id, province, period` | positive-saving swaps |
| POST | `/plan` | `PlanRequest` | `MonthPlan` |
| POST | `/explain` | `{kind, facts}` | `{text, provider}` |

All money fields are integers, every money response carries `currency`, `province`, `period`, `price_snapshot_id`.

## Error handling
- Validation errors (negative values, unit mismatch, unknown ids) → `EngineValidationError` → HTTP 422 with field path.
- Missing price → `MissingPriceError(commodity_ids)` → HTTP 409 with list, frontend prompts "enter your market price".
- Explainer provider failure or guard rejection → silently fall back to template; log reason (without PII).

## Testing strategy
Unit tests for worked examples (including a hand-checked "sayur asam vs lodeh" fixture). Hypothesis properties:

| # | Property | Req |
|---|---|---|
| P1 | `div_round_half_up` error ≤ ½ and result ≥ 0 | 1.2 |
| P2 | Recipe cost == Σ line costs | 1.3, 4.1 |
| P3 | More portions never cheaper | 4.4 |
| P4 | Σ contributions == cost_now − cost_prev | 5.2 |
| P5 | Swap savings == before − after; surfaced swaps have savings > 0 | 6.2, 6.3 |
| P6 | Feasible plan ⇒ total ≤ budget, all slots filled, weekly cap and protein quota respected | 7.3, 7.4 |
| P7 | Baseline ≤ budget ⇒ zero changes | 7.2 |
| P8 | Higher budget ⇒ changes are a prefix | 7.7 |
| P9 | Identical input ⇒ byte-identical JSON | 9.1 |
| P10 | Template explanation always passes guard; injected foreign number always fails | 8.2 |
| P11 | Price resolution respects priority and never returns zero for missing | 3.2, 3.4 |

## Open questions
- LLM provider for `LLMExplainer` (Bedrock vs. Anthropic API vs. other): decide by week 2; template works meanwhile.
- data.go.id license/terms and latest available month; PIHPS export terms.
- Which recipe ingredients lack official prices (expected: asam jawa, labu siam, kacang panjang) → reference estimates needed.
