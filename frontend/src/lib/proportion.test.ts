import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { rupiahFromApi } from "./money";
import { barWhole, impactWidths, segmentWidths } from "./proportion";

const r = (n: number) => rupiahFromApi(n);

describe("segmentWidths", () => {
  it("is the whole-percent share of each part, rounded down", () => {
    expect(segmentWidths([r(4_000_000), r(1_391_358), r(1_700_000)], r(20_000_000))).toEqual([20, 6, 8]);
  });

  it("is all zeros when the whole is not positive and ignores negative parts", () => {
    expect(segmentWidths([r(5), r(7)], r(0))).toEqual([0, 0]);
    expect(segmentWidths([r(-5), r(10)], r(20))).toEqual([0, 50]);
  });

  it("property: every width is within 0..100 and the widths never add up to more than 100", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 50_000_000 }), { maxLength: 6 }), fc.integer({ min: 0, max: 50_000_000 }), (parts, left) => {
        const wrapped = parts.map(r);
        const widths = segmentWidths(wrapped, barWhole(wrapped, r(left)));
        for (const w of widths) {
          expect(w).toBeGreaterThanOrEqual(0);
          expect(w).toBeLessThanOrEqual(100);
        }
        expect(widths.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(100);
      }),
    );
  });
});

describe("barWhole", () => {
  it("is the parts plus what is left, and ignores a negative remainder", () => {
    expect(barWhole([r(10), r(20)], r(5))).toEqual(r(35));
    expect(barWhole([r(10), r(20)], r(-8))).toEqual(r(30));
  });
});

describe("impactWidths", () => {
  it("gives the largest absolute impact 100 and the others a share of it, at least 1", () => {
    expect(impactWidths([r(17_577), r(17_550), r(-100)])).toEqual([100, 99, 1]);
  });

  it("is all zeros when every impact is zero", () => {
    expect(impactWidths([r(0), r(0)])).toEqual([0, 0]);
  });
});
