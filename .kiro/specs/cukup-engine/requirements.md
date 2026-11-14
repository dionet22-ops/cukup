# Requirements: Cukup Engine

## Introduction
The Cukup Engine is the deterministic core shared by every micro-app. It turns public food prices into per-unit prices, costs a family's dishes as bills of materials, explains what changed month over month, evaluates ingredient swaps, plans a month of dishes within a budget, aggregates weekly shopping lists, surfaces market price movers, and reports budget impact. An AI explainer turns engine output into plain language without ever producing numbers of its own.

Glossary: **Commodity** = a priced ingredient (e.g. `cabai_rawit_merah`). **Recipe** = a dish with ingredient lines. **Household** = adults/children with portion factors. **Period** = month `YYYY-MM`. **Price snapshot** = an immutable set of prices for a province and period.

---

### Requirement 1: Money representation
**User story:** As a user, I want every rupiah figure to be exact and consistent, so that I can trust the app with my budget.

**Acceptance criteria**
1. THE SYSTEM SHALL represent all money values as non-negative integers of rupiah.
2. THE SYSTEM SHALL perform every money division with a single round-half-up helper on integers.
3. WHEN a total is displayed together with its lines THE SYSTEM SHALL ensure the total equals the exact sum of the displayed lines.
4. IF a money computation would produce a negative value or receive a negative input THEN THE SYSTEM SHALL raise a validation error instead of returning a value.

### Requirement 2: Units and quantities
**User story:** As a user, I want ingredients measured consistently, so that prices per kg, litre, or piece compare fairly.

**Acceptance criteria**
1. THE SYSTEM SHALL store quantities as integers in a base unit of grams, millilitres, or pieces.
2. THE SYSTEM SHALL store commodity prices as integer rupiah per reference unit (1 kg, 1 litre, or 1 piece).
3. WHEN a recipe line uses a unit different from its commodity's base unit THE SYSTEM SHALL reject the recipe with an error naming the line.
4. THE SYSTEM SHALL compute a line cost as `div_round_half_up(price_per_reference_unit × quantity_base, reference_unit_size)`.

### Requirement 3: Prices and provenance
**User story:** As a user in a specific province, I want local prices with a clear source, so that I know how reliable each number is.

**Acceptance criteria**
1. THE SYSTEM SHALL import monthly price snapshots per province and period from versioned files and assign each snapshot a stable `price_snapshot_id` derived as `'<province>:<YYYY-MM>:<first 8 hex digits of the SHA-256 of the canonical JSON content>'`.
2. WHEN resolving a commodity price THE SYSTEM SHALL use this priority: user override for that household → official price for the province → official national average → seeded reference estimate.
3. THE SYSTEM SHALL return the source tag (`user`, `official_province`, `official_national`, `reference_estimate`) with every resolved price.
4. IF no price can be resolved for a commodity THEN THE SYSTEM SHALL report the commodity as missing and SHALL NOT substitute zero.
5. Reference estimate prices SHALL be loaded from `data/seed/reference_prices.json`, where each entry has the fields `commodity_id`, `price_per_ref_unit` (integer rupiah), `basis_note` (string), and `as_of` (string `YYYY-MM`).
6. WHEN a reference estimate's `as_of` is older than three months before the requested period THE SYSTEM SHALL include a `stale: true` flag on the resolved price, and the UI SHALL display a staleness badge alongside the estimate badge.

### Requirement 4: Recipe costing
**User story:** As Sari, I want to see what each of my dishes costs my family this month, so that I know which dishes are expensive now.

**Acceptance criteria**
1. WHEN a recipe, household, province, and period are given THE SYSTEM SHALL return the cost per family meal as the sum of its line costs scaled to the household's total portion factor.
2. THE SYSTEM SHALL compute the household portion factor in permille from adults (default 1000‰ each) and children (default 500‰ each, configurable).
3. THE SYSTEM SHALL return each line's quantity, resolved price, source tag, and line cost.
4. WHEN the household portion factor increases THE SYSTEM SHALL never return a lower cost for the same recipe and prices.

### Requirement 5: Month-over-month change and cost drivers
**User story:** As Sari, I want to know why a dish got more expensive, so that I can decide what to change.

**Acceptance criteria**
1. WHEN two periods are given THE SYSTEM SHALL return the cost in each period, the absolute change in rupiah, and the change in basis points.
2. THE SYSTEM SHALL return per-ingredient contributions whose sum equals the total absolute change exactly.
3. THE SYSTEM SHALL rank contributions by absolute value, breaking ties by commodity id.
4. IF the previous-period cost is zero THEN THE SYSTEM SHALL return the percentage change as undefined rather than dividing by zero.

### Requirement 6: Equivalent swaps
**User story:** As Sari, I want swap ideas that keep my dish recognisable but cheaper, so that I don't have to give up what my family likes.

**Acceptance criteria**
1. THE SYSTEM SHALL only propose swaps from a curated rule set (from commodity, to commodity, quantity ratio in permille, applicable recipe tags, flavor note).
2. WHEN evaluating a swap for a recipe THE SYSTEM SHALL return the cost before, the cost after, and the savings, where savings equals before minus after exactly.
3. THE SYSTEM SHALL only present swaps whose savings are greater than zero.
4. THE SYSTEM SHALL NOT generate swap rules at runtime with the LLM.

### Requirement 7: Monthly plan within budget
**User story:** As Sari, I want a month of dishes that fits my food budget with as few changes to my usual menu as possible, so that the family barely notices.

**Acceptance criteria**
1. WHEN given favorites, slots per day, days in month, staple settings, and a budget THE SYSTEM SHALL build a baseline plan by rotating favorites in stable order.
2. IF the baseline total is within budget THEN THE SYSTEM SHALL return the baseline with zero changes.
3. IF the baseline total exceeds budget THEN THE SYSTEM SHALL apply candidate changes in a fixed total ordering by `(-savings_per_disruption, disruption, action_id)` until the total is within budget, where `savings_per_disruption = div_round_half_up(savings * 1000, disruption)` and `action_id = '<kind>:<recipe_id>:<rule_id or slot_index>'`.
4. THE SYSTEM SHALL assign a disruption value of 1 to ingredient-swap actions and a disruption value of 2 to dish-replacement actions.
5. THE SYSTEM SHALL only include candidate changes whose savings are greater than zero.
6. THE SYSTEM SHALL respect a maximum number of occurrences per dish per week and a minimum share of protein-tagged dishes.
7. IF no combination of available changes brings the total within budget THEN THE SYSTEM SHALL return the cheapest plan found, `feasible = false`, and the shortfall in rupiah.
8. THE SYSTEM SHALL return the list of applied changes, each with its savings, and a total that equals the sum of slot costs plus staples.
9. WHEN the budget increases and all other inputs are equal THE SYSTEM SHALL return a list of changes that is a prefix of the list returned for the lower budget.

### Requirement 8: AI explainer with number guard
**User story:** As a user, I want a short human explanation of what changed, so that I understand it without reading tables, and I want it to be correct.

**Acceptance criteria**
1. THE SYSTEM SHALL generate explanations only from an engine `facts` object.
2. WHEN an explanation contains a number not present in `facts` after normalization THE SYSTEM SHALL discard it and return the deterministic template explanation instead.
3. THE SYSTEM SHALL normalize numbers in LLM output before guard-checking them using the following rules:
   - `Rp 46.000` and `Rp46.000` → `46000`
   - `46rb` and `46 ribu` → `46000`
   - `1,9 juta` → `1900000`
   - `46K` → `46000`
   - `7%` and `7,4%` → `700` and `740` (basis points)
   - Ranges such as `Rp40.000–50.000`: each end is extracted and checked independently.
   - Any number expressed in spelled-out word form (e.g., `empat puluh`) SHALL cause the guard to reject the entire response and fall back to the template explainer.
4. THE SYSTEM SHALL work with no LLM configured by using the template explainer.
5. THE SYSTEM SHALL label every explanation with its provider (`template` or `llm`).

### Requirement 9: Determinism and auditability
**User story:** As a judge or auditor, I want to reproduce any number on screen, so that I can trust the system.

**Acceptance criteria**
1. WHEN called twice with identical inputs THE SYSTEM SHALL return byte-identical serialized output.
2. THE SYSTEM SHALL include `price_snapshot_id`, `period`, and `province` in every response that contains money.

### Requirement 10: API
**User story:** As the frontend, I want a small typed API, so that micro-apps can use the engine without duplicating logic.

**Acceptance criteria**
1. THE SYSTEM SHALL expose endpoints for prices, dish cost, dish change breakdown, swap evaluation, monthly plan, shopping list, market movers, budget impact, and explanation.
2. IF a request is invalid THEN THE SYSTEM SHALL respond with HTTP 422 and a field-level error message.
3. THE SYSTEM SHALL never compute money in API routers; routers only validate, call the engine, and serialize.

### Requirement 11: Weekly shopping list
**User story:** As Sari, I want a shopping list for the week ahead so that I can go to the market once and buy the right amounts.

**Acceptance criteria**
1. WHEN given a weekly slice of a month plan (7 days of slots plus staple settings), a household, a province, and a period THE SYSTEM SHALL return one line per commodity aggregating the total quantity needed across all slots and staples.
2. THE SYSTEM SHALL compute the estimated cost for each shopping line using the same line-cost rounding as Requirement 2.4.
3. THE SYSTEM SHALL ensure the shopping list total equals the sum of its line costs exactly.
4. THE SYSTEM SHALL include the source tag for each commodity's resolved price.
5. WHEN the same commodity appears in multiple slots THE SYSTEM SHALL sum its quantities before costing, not cost each occurrence separately.

### Requirement 12: Market movers (Radar Pasar)
**User story:** As Sari, I want to see which ingredients in my menu changed price the most this week, and what that means for my monthly food bill, so that I can respond before the month is over.

**Acceptance criteria**
1. WHEN given two price snapshots (previous and current), a household's favorite recipes, and the current month plan THE SYSTEM SHALL return one row per commodity used in those recipes.
2. THE SYSTEM SHALL return for each commodity: the price in each snapshot, the absolute change in rupiah, the change in basis points, and the rupiah impact on the current month plan (change per occurrence × number of occurrences in the plan).
3. THE SYSTEM SHALL sort results by absolute rupiah impact on the plan descending, breaking ties by commodity id ascending.
4. IF a commodity has no price in one of the snapshots THE SYSTEM SHALL omit it from the results and report it in a `missing_in` field indicating which snapshot lacked it.
5. THE SYSTEM SHALL include both `price_snapshot_id` values in the response.

### Requirement 13: Deterministic demo fixture
**User story:** As a hackathon judge, I want to run the demo and see numbers that trace back to the seed data, so that I can verify the engine's correctness.

**Acceptance criteria**
1. THE SYSTEM SHALL include a `data/seed/demo_household.json` file describing a fictional household (the Sari persona) with province, adults, children, child_factor_permille, food budget, and a list of favorite recipe ids.
2. THE SYSTEM SHALL include two pinned price snapshot files whose `price_snapshot_id` values are recorded in the demo household file under `demo_snapshot_prev` and `demo_snapshot_now`.
3. WHEN the demo is run using the pinned snapshot ids THE SYSTEM SHALL return the same cost changes every time, regardless of any other price data present.
4. The product-level description of "sayur asam up, lodeh roughly stable" SHALL be treated as illustrative; the authoritative percentages are whatever the engine computes from the pinned demo data, and those computed values SHALL be used in all demo scripts and judge-facing materials.
