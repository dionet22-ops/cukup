import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { parseDigits } from "./input";

// Feature: bento-ui, Property 14
// Validates: Requirements 13.3, 13.7, 18.2
describe("parseDigits (Property 14)", () => {
  it("returns the integer for any digit-only string that is a safe integer", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: Number.MAX_SAFE_INTEGER }), (n) => {
        expect(parseDigits(String(n))).toBe(n);
      }),
      { numRuns: 100 },
    );
  });

  it("accepts leading zeros and returns the numeric value", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000_000 }),
        fc.integer({ min: 1, max: 5 }),
        (n, zeros) => {
          expect(parseDigits("0".repeat(zeros) + String(n))).toBe(n);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("returns null for any string containing a non-digit character", () => {
    fc.assert(
      fc.property(
        fc.string({ unit: "binary", maxLength: 20 }).filter((s) => !/^\d+$/.test(s)),
        (s) => {
          expect(parseDigits(s)).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });

  it("returns null for digit-only strings above the safe integer range", () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: BigInt(Number.MAX_SAFE_INTEGER) + 1n, max: 10n ** 40n }),
        (b) => {
          expect(parseDigits(b.toString())).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });

  it("agrees with the specification on arbitrary digit-biased strings", () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[0-9 .,\-+eRp]{0,18}$/),
        (s) => {
          const expectDigits = /^\d+$/.test(s) && Number.isSafeInteger(Number(s));
          const result = parseDigits(s);
          if (expectDigits) expect(result).toBe(Number(s));
          else expect(result).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });

  it("rejects empty, signed, decimal, separated and padded inputs", () => {
    for (const s of ["", " ", "-1", "+1", "1.5", "1,5", "1.000", "1e3", " 12", "12 ", "12\n", "Rp 1000", "١٢٣"]) {
      expect(parseDigits(s)).toBeNull();
    }
  });
});
