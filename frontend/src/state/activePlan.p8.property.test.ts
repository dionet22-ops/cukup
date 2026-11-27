/**
 * Feature: polish-v2, Property 8: Repeated accept is idempotent
 * **Validates: Requirements 3.8, 3.14**
 */

import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { planResponse } from "../lib/schemas";
import { deriveActivePlan } from "./activePlan";
import { acceptSwap, type SwapChoices } from "./swaps";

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
      total_savings: 0,
    },
  });

const scenario = fc
  .array(fc.integer({ min: 0, max: 50_000 }), { minLength: 1, maxLength: 8 })
  .chain((savings) =>
    fc.record({
      savings: fc.constant(savings),
      preAccepted: fc.subarray(savings.map((_, i) => i)),
      target: fc.integer({ min: 0, max: savings.length - 1 }),
      n: fc.integer({ min: 1, max: 10 }),
    }),
  );

describe("Property 8: repeated accept is idempotent", () => {
  it("N accepts of one Suggestion equal one accept, in state and in the Active_Plan", () => {
    fc.assert(
      fc.property(scenario, ({ savings, preAccepted, target, n }) => {
        const plan = makePlan(savings);
        const start: SwapChoices = {
          accepted: preAccepted.filter((i) => i !== target).map((i) => ({ recipeId: `r${i}`, ruleId: `s${i}` })),
          skipped: [],
        };
        const once = acceptSwap(start, `r${target}`, `s${target}`);
        let many = start;
        for (let k = 0; k < n; k++) many = acceptSwap(many, `r${target}`, `s${target}`);

        expect(many).toEqual(once);
        const viewOnce = deriveActivePlan(plan, [], once);
        const viewMany = deriveActivePlan(plan, [], many);
        expect(viewMany.totalForDisplay).toEqual(viewOnce.totalForDisplay);
        expect(viewMany.planVersion).toBe(viewOnce.planVersion);
        expect(viewMany.accepted.map((c) => c.action_id)).toEqual(viewOnce.accepted.map((c) => c.action_id));
        expect(viewMany.accepted.filter((c) => c.action_id === `swap:r${target}:s${target}`)).toHaveLength(1);
      }),
      { numRuns: 100 },
    );
  });
});
