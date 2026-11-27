/**
 * polish-v2 task 4.4. Feature: polish-v2, Property 7: Accept then undo restores the prior Active_Plan.
 * Fictional data only.
 *
 * **Validates: Requirements 3.5, 3.13**
 */

import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { rupiahFromApi } from "../lib/money";
import { deriveActivePlan } from "./activePlan";
import { type SwapChoices, acceptSwap, swapActionId, undoAccept } from "./swaps";

type Plan = Parameters<typeof deriveActivePlan>[0];
type Shopping = Parameters<typeof deriveActivePlan>[1][number];

const arbSwap = fc.record({
  recipeId: fc.constantFrom("r_a", "r_b", "r_c", "r_d"),
  ruleId: fc.constantFrom("u1", "u2", "u3"),
  savings: fc.integer({ min: 0, max: 200_000 }),
});

const arbScenario = fc
  .record({
    swaps: fc.uniqueArray(arbSwap, { minLength: 1, maxLength: 8, selector: (s) => `${s.recipeId}:${s.ruleId}` }),
    baseline: fc.integer({ min: 1_000_000, max: 5_000_000 }),
    budget: fc.integer({ min: 500_000, max: 5_000_000 }),
    mask: fc.array(fc.constantFrom("accepted", "skipped", "none"), { minLength: 8, maxLength: 8 }),
    pick: fc.nat(),
    weeks: fc.uniqueArray(fc.integer({ min: 1, max: 5 }), { maxLength: 5 }),
    unknownAccepted: fc.boolean(),
  })
  .map((s) => {
    const changes = s.swaps.map((w) => ({
      action_id: swapActionId(w.recipeId, w.ruleId),
      kind: "swap",
      recipe_id: w.recipeId,
      rule_id: w.ruleId,
      savings: rupiahFromApi(w.savings),
    }));
    const plan = {
      plan: {
        changes,
        baseline_total: rupiahFromApi(s.baseline),
        budget: rupiahFromApi(s.budget),
        total: rupiahFromApi(s.baseline),
      },
    } as unknown as Plan;
    const shopping = s.weeks.map((week_index) => ({ week_index, lines: [], total: 0 }) as unknown as Shopping);
    const decisions: SwapChoices = { accepted: [], skipped: [] };
    s.swaps.forEach((w, i) => {
      const m = s.mask[i];
      if (m === "accepted") decisions.accepted.push({ recipeId: w.recipeId, ruleId: w.ruleId });
      if (m === "skipped") decisions.skipped.push({ recipeId: w.recipeId, ruleId: w.ruleId, period: "2026-11" });
    });
    if (s.unknownAccepted) decisions.accepted.push({ recipeId: "r_gone", ruleId: "u_gone" });
    // The target is a Suggestion: a change with no Decision yet.
    const open = s.swaps.filter((_, i) => s.mask[i] === "none");
    const target = open.length ? open[s.pick % open.length] : null;
    return { plan, shopping, decisions, target };
  });

describe("Property 7: accept then undo restores the prior Active_Plan", () => {
  it("deriveActivePlan after accept then undo equals the view before accept", () => {
    fc.assert(
      fc.property(arbScenario, ({ plan, shopping, decisions, target }) => {
        fc.pre(target !== null);
        const { recipeId, ruleId } = target as { recipeId: string; ruleId: string };
        const before = deriveActivePlan(plan, shopping, decisions);

        const accepted = acceptSwap(decisions, recipeId, ruleId);
        const during = deriveActivePlan(plan, shopping, accepted);
        expect(during.accepted.map((c) => c.action_id)).toContain(swapActionId(recipeId, ruleId));

        const restored = deriveActivePlan(plan, shopping, undoAccept(accepted, recipeId, ruleId));
        expect(restored).toEqual(before);
        expect(restored.planVersion).toBe(before.planVersion);
        // Opaque Rupiah values are fresh frozen objects: compare by value, not identity.
        expect(restored.totalForDisplay).toEqual(before.totalForDisplay);
      }),
      { numRuns: 100 },
    );
  });
});
