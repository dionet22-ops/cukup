import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { acceptedActionIds } from "../lib/plan";
import { acceptSwap, swapActionId, undoAccept, type SwapChoices } from "./swaps";

const id = fc.stringMatching(/^[a-z0-9_]{1,8}$/);
const choice = fc.record({ recipeId: id, ruleId: id });
const key = (c: { recipeId: string; ruleId: string }) => `${c.recipeId}|${c.ruleId}`;

const stateArb: fc.Arbitrary<SwapChoices> = fc.record({
  accepted: fc.uniqueArray(choice, { selector: key, maxLength: 6 }),
  skipped: fc.array(fc.record({ recipeId: id, ruleId: id, period: fc.constant("2026-11") }), {
    maxLength: 6,
  }),
});

describe("swaps state transitions", () => {
  // Feature: bento-ui, Property 11
  // **Validates: Requirements 9.3, 9.4**
  it("accept then undo restores the swap state", () => {
    fc.assert(
      fc.property(stateArb, choice, (state, pick) => {
        fc.pre(!state.accepted.some((a) => key(a) === key(pick)));
        const accepted = acceptSwap(state, pick.recipeId, pick.ruleId);
        expect(acceptedActionIds(accepted)).toContain(swapActionId(pick.recipeId, pick.ruleId));
        expect(undoAccept(accepted, pick.recipeId, pick.ruleId)).toEqual(state);
      }),
      { numRuns: 100 },
    );
  });

  it("accepting the same swap twice is idempotent", () => {
    const state: SwapChoices = { accepted: [], skipped: [] };
    const once = acceptSwap(state, "r1", "tempe");
    expect(acceptSwap(once, "r1", "tempe")).toEqual(once);
  });
});
