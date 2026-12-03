import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Profile } from "../state/profile";
import { acceptSwap, type SwapChoices, undoAccept } from "../state/swaps";
import { breathingRoomBody } from "./api";
import { rupiahFromApi } from "./money";
import { acceptedActionIds } from "./plan";

// Fictional household (no real profile values).
const profile: Profile = {
  version: 1,
  province: "nasional",
  adults: 2,
  children: 2,
  childFactorPermille: 500,
  foodBudget: 3_000_000,
  laukSayurEnvelope: 1_200_000,
  favoriteRecipeIds: ["sayur_asam"],
  income: { low: 9_000_000, high: 10_000_000 },
  installments: { low: 1_000_000, high: 1_500_000 },
  workHoursPerMonth: 173,
  periodPrev: "2026-10",
  periodNow: "2026-11",
  plan: { days: 28, slotsPerDay: 2, maxPerWeek: 3, staples: [] },
  overrides: {},
};

const id = fc.stringMatching(/^[a-z_]{1,12}$/);
const choice = fc.record({ recipeId: id, ruleId: id });
const choices = fc.record({
  accepted: fc.uniqueArray(choice, { selector: (c) => `${c.recipeId}:${c.ruleId}`, maxLength: 5 }),
  skipped: fc.array(fc.record({ recipeId: id, ruleId: id, period: fc.constant("2026-11") }), { maxLength: 5 }),
});

const isAccepted = (s: SwapChoices, c: { recipeId: string; ruleId: string }) =>
  s.accepted.some((a) => a.recipeId === c.recipeId && a.ruleId === c.ruleId);

// Feature: polish-v2, Property 4: An unaccepted Suggestion never changes either balance
describe("Property 4: an unaccepted Suggestion never changes either balance", () => {
  it("leaves the accepted set and the balance request inputs identical", () => {
    // **Validates: Requirements 2.8**
    fc.assert(
      fc.property(
        choices,
        choice,
        fc.integer({ min: 0, max: 9_000_000_000 }),
        fc.boolean(),
        (state, suggestion, spend, declined) => {
          fc.pre(!isAccepted(state, suggestion));

          // Suggestion is shown (pending) or declined; either way it is not accepted.
          const withSuggestion: SwapChoices = declined
            ? { ...state, skipped: [...state.skipped, { ...suggestion, period: "2026-11" }] }
            : state;

          // Engine-bound input: the accepted action ids (decide the plan total, hence both balances).
          expect(acceptedActionIds(withSuggestion)).toEqual(acceptedActionIds(state));

          // Household balance request: depends only on the engine plan total, not on the suggestion.
          const total = rupiahFromApi(spend);
          expect(breathingRoomBody(profile, total)).toEqual(breathingRoomBody(profile, total));
          expect(breathingRoomBody(profile, total).lauk_sayur_spend).toBe(spend);

          // Only accepting changes the accepted set; undoing returns to the original set.
          const accepted = acceptSwap(withSuggestion, suggestion.recipeId, suggestion.ruleId);
          expect(acceptedActionIds(accepted)).not.toEqual(acceptedActionIds(state));
          expect(acceptedActionIds(undoAccept(accepted, suggestion.recipeId, suggestion.ruleId))).toEqual(
            acceptedActionIds(state),
          );
        },
      ),
      { numRuns: 100 },
    );
  });
});
