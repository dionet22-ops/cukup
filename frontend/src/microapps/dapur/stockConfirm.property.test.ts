/**
 * superapp-v1 task 3.3.
 * Feature: superapp-v1, Property 9: Stock subtraction needs confirmation
 * **Validates: Requirements 12.4, 12.5, 12.6**
 *
 * Fictional data only.
 */

import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { ownedKey } from "../../state/owned";
import { MEALS, type ScheduleSlot } from "../../state/schedule";
import { buildNeedsRequest, needsStockConfirmation, ownedCommodityIds } from "./stockConfirm";

const RECIPES = ["r-a", "r-b", "r-c", "r-d", "r-e", "r-f"];
const COMMODITIES = ["c-1", "c-2", "c-3", "c-4", "c-5"];

const slotsArb = fc.uniqueArray(
  fc.record({
    date: fc.integer({ min: 1, max: 28 }).map((d) => `2026-03-${String(d).padStart(2, "0")}`),
    meal: fc.constantFrom(...MEALS),
    recipeId: fc.constantFrom(...RECIPES),
    portions: fc.integer({ min: 1, max: 20 }),
  }),
  { maxLength: 12, selector: (s) => `${s.date}|${s.meal}` },
) as fc.Arbitrary<ScheduleSlot[]>;

const marksArb = fc
  .array(fc.tuple(fc.constantFrom(...RECIPES), fc.constantFrom(...COMMODITIES)), { maxLength: 20 })
  .map((pairs) => pairs.map(([r, c]) => ownedKey(r, c)));

const recipeOf = (mark: string): string => mark.slice(0, mark.indexOf("|"));

const RUNS = { numRuns: 200 };

describe("Feature: superapp-v1, Property 9: Stock subtraction needs confirmation", () => {
  it("without confirmation there is no owned field and the request equals the no-marks request", () => {
    fc.assert(
      fc.property(slotsArb, marksArb, (saved, marks) => {
        const req = buildNeedsRequest(saved, marks, false);
        expect("owned" in req).toBe(false);
        expect(req).toEqual(buildNeedsRequest(saved, [], false));
        expect(req).toEqual(buildNeedsRequest(saved, [], true));
        expect(req.slots).toEqual(saved);
      }),
      RUNS,
    );
  });

  it("with confirmation owned is exactly the marked ids of recipes in the saved schedule, deduplicated", () => {
    fc.assert(
      fc.property(slotsArb, marksArb, (saved, marks) => {
        const inSaved = new Set(saved.map((s) => s.recipeId));
        const expected = [
          ...new Set(
            marks
              .map((m) => m.split("|") as [string, string])
              .filter(([r]) => inSaved.has(r))
              .map(([, c]) => c),
          ),
        ].sort();
        const req = buildNeedsRequest(saved, marks, true);
        expect(req.slots).toEqual(saved);
        if (expected.length === 0) {
          expect("owned" in req).toBe(false);
        } else {
          expect(req.owned).toEqual(expected);
          expect(new Set(req.owned).size).toBe(req.owned?.length);
        }
      }),
      RUNS,
    );
  });

  it("marks only for recipes outside the saved schedule (e.g. draft-only) never add owned", () => {
    fc.assert(
      fc.property(slotsArb, marksArb, (saved, marks) => {
        const inSaved = new Set(saved.map((s) => s.recipeId));
        const unrelated = marks.filter((m) => !inSaved.has(recipeOf(m)));
        expect("owned" in buildNeedsRequest(saved, unrelated, true)).toBe(false);
        expect(ownedCommodityIds(saved, unrelated)).toEqual([]);
        expect(needsStockConfirmation(saved, unrelated)).toBe(false);
      }),
      RUNS,
    );
  });

  it("needsStockConfirmation is true iff at least one relevant mark exists", () => {
    fc.assert(
      fc.property(slotsArb, marksArb, (saved, marks) => {
        const inSaved = new Set(saved.map((s) => s.recipeId));
        const relevant = marks.some((m) => inSaved.has(recipeOf(m)));
        expect(needsStockConfirmation(saved, marks)).toBe(relevant);
      }),
      RUNS,
    );
  });
});
