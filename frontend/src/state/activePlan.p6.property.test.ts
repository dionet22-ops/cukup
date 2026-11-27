/**
 * polish-v2 task 4.3.
 * Property 6: Reject is a no-op on the Active_Plan.
 * **Validates: Requirements 3.4**
 */

import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { rawInt } from "../lib/money";
import { planResponse } from "../lib/schemas";
import { deriveActivePlan } from "./activePlan";
import type { SwapChoices } from "./swaps";

const change = (i: number, savings: number) => ({
  action_id: `swap:r${i}:s${i}`,
  kind: "swap" as const,
  savings,
  disruption: 1,
  description_id: "x",
  description_en: "x",
  recipe_id: `r${i}`,
  from_commodity: "a",
  to_commodity: "b",
  rule_id: `s${i}`,
  slot_index: null,
  replacement_recipe_id: null,
});

const makePlan = (savings: number[]) =>
  planResponse.parse({
    currency: "IDR",
    price_snapshot_id: "snap-fiktif",
    period: "2026-11",
    province: "fiktif",
    plan: {
      slots: [],
      changes: savings.map((s, i) => change(i, s)),
      total: 1_000_000,
      feasible: true,
      shortfall: 0,
      budget: 1_000_000,
      baseline_total: 1_000_000,
      total_savings: savings.reduce((a, b) => a + b, 0),
    },
  });

const scenario = fc
  .array(fc.integer({ min: 0, max: 50_000 }), { minLength: 1, maxLength: 12 })
  .chain((savings) =>
    fc.record({
      savings: fc.constant(savings),
      acceptedIdx: fc.uniqueArray(fc.nat(savings.length - 1), { maxLength: savings.length - 1 }),
      pick: fc.nat(),
    }),
  );

describe("Property 6: reject is a no-op on the Active_Plan", () => {
  it("keeps the plan version, total, accepted set and shopping lists, and records the Decision as rejected", () => {
    fc.assert(
      fc.property(scenario, ({ savings, acceptedIdx, pick }) => {
        const plan = makePlan(savings);
        const accepted = acceptedIdx.map((i) => ({ recipeId: `r${i}`, ruleId: `s${i}` }));
        const candidates = savings.map((_, i) => i).filter((i) => !acceptedIdx.includes(i));
        const target = candidates[pick % candidates.length];

        const before: SwapChoices = { accepted, skipped: [] };
        const after: SwapChoices = {
          accepted,
          skipped: [{ recipeId: `r${target}`, ruleId: `s${target}`, period: "2026-11" }],
        };

        const a = deriveActivePlan(plan, [], before);
        const b = deriveActivePlan(plan, [], after);

        expect(b.planVersion).toBe(a.planVersion);
        expect(rawInt(b.totalForDisplay)).toBe(rawInt(a.totalForDisplay));
        expect(b.accepted).toEqual(a.accepted);
        expect(b.shoppingByWeek).toEqual(a.shoppingByWeek);
        expect(b.dependentDecisionsDropped).toEqual(a.dependentDecisionsDropped);
        expect(b.rejected.map((c) => c.action_id)).toEqual([`swap:r${target}:s${target}`]);
        expect(b.suggestions.length).toBe(a.suggestions.length - 1);
      }),
      { numRuns: 100 },
    );
  });
});
