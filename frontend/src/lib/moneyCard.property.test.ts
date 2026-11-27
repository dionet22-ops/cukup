import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { shortfallDisplay } from "./moneyCard";

// Feature: polish-v2, Property 3: Shortfall display never carries a minus sign
describe("Property 3: shortfall display never carries a minus sign", () => {
  it("returns abs amount, isShortfall iff negative, and no '-' in rendered text", () => {
    // **Validates: Requirements 2.6**
    fc.assert(
      fc.property(
        fc.integer({ min: -9_000_000_000_000, max: 9_000_000_000_000 }),
        (remaining) => {
          const d = shortfallDisplay(remaining);
          expect(d.isShortfall).toBe(remaining < 0);
          expect(d.amount).toBe(Math.abs(remaining));
          expect(d.amount).toBeGreaterThanOrEqual(0);
          const plain = `Rp${d.amount}`;
          const grouped = `Rp${d.amount.toLocaleString("id-ID")}`;
          expect(plain).not.toContain("-");
          expect(grouped).not.toContain("-");
        },
      ),
      { numRuns: 100 },
    );
  });
});
