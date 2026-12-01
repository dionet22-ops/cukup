import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { WISH_STATUSES, type WishItem, countedSavings } from "./wishlist";

const RUNS = { numRuns: 150 };

const itemArb: fc.Arbitrary<WishItem> = fc.record(
  {
    id: fc.string({ minLength: 1, maxLength: 8 }),
    name: fc.string({ minLength: 1, maxLength: 12 }),
    price: fc.integer({ min: 0, max: 100_000_000 }),
    createdAt: fc.constant("2026-02-20T00:00:00.000Z"),
    status: fc.constantFrom(...WISH_STATUSES),
  },
  { requiredKeys: ["id", "name", "price", "createdAt"] },
);
const listArb = fc.array(itemArb, { maxLength: 20 });

describe("Feature: superapp-v1, Property 11: Dropped wishes are not savings", () => {
  // Validates: Requirements 14.8
  it("never counts a dropped item and keeps every other item, in order", () => {
    fc.assert(
      fc.property(listArb, (items) => {
        const counted = countedSavings(items);
        expect(counted.some((i) => i.status === "dropped")).toBe(false);
        expect(counted).toEqual(items.filter((i) => i.status !== "dropped"));
      }),
      RUNS,
    );
  });

  it("an item changed to dropped is no longer counted", () => {
    fc.assert(
      fc.property(listArb, fc.nat(), (items, k) => {
        fc.pre(items.length > 0);
        const index = k % items.length;
        const changed = items.map((i, n) => (n === index ? { ...i, status: "dropped" as const } : i));
        expect(countedSavings(changed)).not.toContain(changed[index]);
        expect(countedSavings(changed).length).toBeLessThanOrEqual(countedSavings(items).length);
      }),
      RUNS,
    );
  });

  it("does not mutate the input list", () => {
    fc.assert(
      fc.property(listArb, (items) => {
        const before = structuredClone(items);
        countedSavings(items);
        expect(items).toEqual(before);
      }),
      RUNS,
    );
  });
});
