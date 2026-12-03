/**
 * polish-v2 task 4.2.
 * **Property 5: Suggestion_Preview is a no-op on the Active_Plan**
 * **Validates: Requirements 3.1**
 *
 * Previewing a Suggestion only reads the derived view. Modelled here as: derive the view, pick the
 * previewed change from `suggestions`, derive again. Inputs are deep-frozen so any write throws.
 * Fictional data only.
 */

import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { rawInt, rupiahFromApi } from "../lib/money";
import { deriveActivePlan } from "./activePlan";
import { type SwapChoices, swapActionId } from "./swaps";

type Plan = Parameters<typeof deriveActivePlan>[0];
type Shopping = Parameters<typeof deriveActivePlan>[1][number];

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value as object)) deepFreeze(v);
  }
  return value;
}

type Spec = { recipeId: string; ruleId: string; savings: number };

const specs = fc.uniqueArray(
  fc.record({
    recipeId: fc.constantFrom("r1", "r2", "r3", "r4", "r5"),
    ruleId: fc.constantFrom("a", "b", "c"),
    savings: fc.integer({ min: 0, max: 500_000 }),
  }),
  { minLength: 1, maxLength: 8, selector: (s) => `${s.recipeId}:${s.ruleId}` },
);

const scenario = fc
  .record({
    specs,
    baseline: fc.integer({ min: 1_000_000, max: 9_000_000 }),
    budget: fc.integer({ min: 500_000, max: 9_000_000 }),
    // Per spec: 0 = suggestion, 1 = accepted, 2 = rejected.
    states: fc.array(fc.constantFrom(0, 1, 2), { minLength: 8, maxLength: 8 }),
    stale: fc.boolean(),
    pick: fc.nat(),
    weeks: fc.uniqueArray(fc.integer({ min: 0, max: 4 }), { maxLength: 5 }),
  })
  .map((s) => {
    const changes = s.specs.map((c: Spec) => ({
      action_id: swapActionId(c.recipeId, c.ruleId),
      kind: "swap",
      recipe_id: c.recipeId,
      rule_id: c.ruleId,
      savings: rupiahFromApi(c.savings),
    }));
    const plan = {
      plan: {
        changes,
        baseline_total: rupiahFromApi(s.baseline),
        total: rupiahFromApi(s.baseline),
        budget: rupiahFromApi(s.budget),
      },
    } as unknown as Plan;
    const decisions: SwapChoices = { accepted: [], skipped: [] };
    s.specs.forEach((c: Spec, i: number) => {
      const st = s.states[i];
      if (st === 1) decisions.accepted.push({ recipeId: c.recipeId, ruleId: c.ruleId });
      if (st === 2) decisions.skipped.push({ recipeId: c.recipeId, ruleId: c.ruleId, period: "2026-11" });
    });
    // A Decision the engine no longer reports.
    if (s.stale) decisions.accepted.push({ recipeId: "gone", ruleId: "gone" });
    const shopping = s.weeks.map((w) => ({ week_index: w, lines: [] }) as unknown as Shopping);
    return { plan, decisions, shopping, pick: s.pick };
  });

describe("Property 5: Suggestion_Preview is a no-op on the Active_Plan", () => {
  it("previewing any suggestion leaves the derived plan, decisions and inputs unchanged", () => {
    fc.assert(
      fc.property(scenario, ({ plan, decisions, shopping, pick }) => {
        deepFreeze(plan);
        deepFreeze(decisions);
        deepFreeze(shopping);
        const decisionsBefore = JSON.stringify(decisions);

        const before = deriveActivePlan(plan, shopping, decisions);
        // Preview: read one suggestion from the view; nothing is written anywhere.
        const previewed = before.suggestions.length > 0 ? before.suggestions[pick % before.suggestions.length] : undefined;
        const after = deriveActivePlan(plan, shopping, decisions);

        expect(after).toEqual(before);
        expect(JSON.stringify(decisions)).toBe(decisionsBefore);
        expect(rawInt(after.totalForDisplay)).toBe(rawInt(before.totalForDisplay));
        expect(after.planVersion).toBe(before.planVersion);
        expect(after.shoppingByWeek).toEqual(before.shoppingByWeek);
        if (previewed) {
          // Still only a Suggestion: not accepted, not rejected.
          expect(after.suggestions).toContain(previewed);
          expect(after.accepted).not.toContain(previewed);
          expect(after.rejected).not.toContain(previewed);
        }
      }),
      { numRuns: 100 },
    );
  });
});
