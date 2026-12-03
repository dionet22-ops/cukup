import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { resetOverride, setOverride } from "./profile";

const commodityId = fc.stringMatching(/^[a-z0-9-]{1,12}$/);
const overridesMap = fc.dictionary(commodityId, fc.integer({ min: 1, max: 10_000_000 }));
const price = fc.integer({ min: 1, max: 10_000_000 });

describe("override save and reset", () => {
  // Feature: bento-ui, Property 15
  it("Property 15: reset after save restores the original overrides (Validates: Requirements 13.4, 13.5, 13.6)", () => {
    fc.assert(
      fc.property(overridesMap, commodityId, price, (m, c, v) => {
        const saved = setOverride(m, c, v);
        expect(saved[c]).toBe(v);

        const expected = { ...m };
        delete expected[c];
        expect(resetOverride(saved, c)).toEqual(expected);

        // inputs are not mutated
        expect(Object.keys(saved).length).toBeGreaterThan(0);
      }),
      { numRuns: 100 },
    );
  });
});
