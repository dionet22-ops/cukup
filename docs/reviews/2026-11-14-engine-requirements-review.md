# Engine Requirements Review — 2026-11-14

**Scope:** `.kiro/specs/cukup-engine/requirements.md` reviewed against `product.md`, `rules.md`, and `tech.md` steering files.
**Reviewer:** Kiro (pre-design pass)
**Status:** Gaps identified; requirements not yet updated.

---

## Requirements Review: `cukup-engine` vs. product, rules, and tech steering

Ordered by impact on correctness or on blocking implementation:

---

**1. No shopping list or weekly list in the engine spec**
The product's Dapur MVP explicitly requires a weekly shopping list as an output. Requirement 7 (monthly plan) returns slots and staples but never aggregates ingredients into a purchase list. The engine needs a `shopping_list` function (aggregate quantities per commodity across a week of slots, resolve to rupiah). Without it, the frontend can't complete the core Dapur job.

**2. Planner tie-breaking is underspecified (determinism at risk)**
Requirement 7.3 says to apply candidate changes "in a fixed order of savings per disruption point", but neither "disruption point" nor the tie-breaking rule when two candidates have equal savings/disruption ratio is defined. Requirement 9.1 demands byte-identical output for identical inputs — without an explicit tie-break (e.g. by commodity id, then by swap rule id), two implementations can produce different plans from the same inputs.

**3. Radar Pasar (price mover) engine call is missing**
Radar Pasar's job is "weekly price movers for *my* ingredients in *my* province, and the rupiah impact on my menu". The spec has no requirement for a `price_delta` or `market_movers` function that lists commodities ordered by absolute/relative change between two snapshots and reports their rupiah impact on the household's menu. The engine covers recipe-level change (Req 5) but not the market-level view Radar Pasar needs.

**4. `reference_estimate` prices have no defined source or update path**
Requirement 3 uses `reference_estimate` as the lowest-priority fallback and says it is "overridable by the user", but nowhere does the spec define how these values enter the system (which file, which schema, what basis), who is responsible for their accuracy, or how they're kept from going stale. Tech steering says they are "seeded" but the spec must state the seed schema and any freshness constraint.

**5. Portion-factor permille arithmetic could overflow for large households or silently floor to zero**
Requirement 4.2 defines the household factor as a sum of permille values, but the formula for scaling the recipe cost to that factor isn't stated. Specifically: is it `cost × total_permille / 1000` using `div_round_half_up`? For a large household (say, 10 adults + 10 children) the factor is 15 000‰, so `cost × 15000 / 1000` is fine — but if someone passes a quantity of 1g and the per-reference-unit cost is very low, the line cost rounds to 0 and the household scaling multiplies zero. The spec needs an explicit worked example and a property: "per-portion cost ≥ 1 rupiah when any line has non-zero quantity and non-zero price."

**6. Negative savings swaps are filtered, but zero-savings swaps are not**
Requirement 6.3 says "only present swaps whose savings are **greater than zero**." This correctly excludes break-even swaps from the UI. However, Requirement 7.3 uses swaps as candidates in the planner. If a swap saves exactly 0 rupiah the planner could loop indefinitely or apply it without making progress. The planner criterion should explicitly mirror Req 6.3 (savings > 0) rather than leaving it implicit.

**7. `price_snapshot_id` stability definition is absent**
Requirement 3.1 says each snapshot gets a "stable `price_snapshot_id`" and Requirement 9.2 requires it in every money response — but the spec doesn't define what stability means. Is it a hash of the file contents, a sequential integer, a `{province}_{period}` slug? If two independent imports of the same file produce different IDs, auditability breaks. The spec needs to state the ID derivation rule.

**8. Number-guard normalization rules are not fully specified**
Requirement 8.2 says numbers must be normalized ("Rp 46.000", "46 ribu", "7%") before the guard checks them, but the normalization rules are not listed. Edge cases include "Rp46rb", "empat puluh enam ribu", "46K", numbers embedded in ranges ("Rp40.000–50.000"), and basis-points vs. percentages. Without a canonical normalization spec, the guard's acceptance/rejection boundary is implementation-defined and hard to test.

**9. The `Dompet` budget envelope is not wired into the engine**
Product principle: Dompet holds the food budget and "Breathing Room". Requirement 7 takes a `budget` parameter but the spec doesn't state where that number comes from or how the engine result feeds back to update Breathing Room. This is a cross-micro-app contract gap: either the engine exposes a `budget_impact` output (food plan total vs. food envelope), or the spec must explicitly say the router is responsible for the join. Leaving it undefined risks Dompet doing rupiah math in the router, which breaks rule: "routers never compute money."

**10. Demo success criteria numbers don't map to any seed data**
The product doc says a judge must see "Sayur asam +38%, lodeh +4%". These percentages must come from the engine — but no seed data file, no price snapshot, and no demo household are defined in the spec. Without specifying which province, which two periods, and what commodity prices produce exactly those percentages, the demo can't be reproduced deterministically. A `demo_household.json` with pinned snapshot IDs needs to be in scope for this spec (or a companion spec must reference it).

---

**Summary of types of gaps:** one missing feature (shopping list), two missing functions (price movers, budget impact), two underspecified algorithms (planner tie-break, number-guard normalization), two missing schema definitions (reference_estimate seed, snapshot ID derivation), one arithmetic edge case (zero-rounding under portion scaling), one logic gap (zero-savings in planner), and one missing demo traceability requirement.
