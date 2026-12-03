import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { groupSlotsByDay, partitionMovers } from "./plan";

const RUNS = { numRuns: 100 };

// Feature: bento-ui, Property 12
describe("groupSlotsByDay", () => {
  it("Property 12: Menu grouping partitions the week's slots by day", () => {
    // **Validates: Requirements 10.2**
    const slotsArb = fc
      .array(fc.record({ day: fc.integer({ min: 0, max: 34 }), id: fc.nat() }), { maxLength: 60 })
      // The engine emits slots ordered by day; sort (stable) so concatenation can equal the input.
      .map((slots) => [...slots].sort((a, b) => a.day - b.day));

    fc.assert(
      fc.property(slotsArb, fc.integer({ min: 1, max: 4 }), fc.integer({ min: 0, max: 4 }), (slots, slotsPerDay, week) => {
        const groups = groupSlotsByDay(slots, slotsPerDay, week);
        const first = 7 * week;
        const expected = slots.filter((s) => s.day >= first && s.day <= first + 6);

        expect(groups.flatMap((g) => g.slots)).toEqual(expected);
        for (const g of groups) {
          expect(g.slots.length).toBeGreaterThan(0);
          expect(g.slots.every((s) => s.day === g.day)).toBe(true);
        }
        const days = groups.map((g) => g.day);
        expect(days).toEqual([...days].sort((a, b) => a - b));
        expect(new Set(days).size).toBe(days.length);
      }),
      RUNS,
    );
  });
});

// Feature: bento-ui, Property 13
describe("partitionMovers", () => {
  it("Property 13: Movers are partitioned by cost direction", () => {
    // **Validates: Requirements 12.1**
    // Small impact range so zero shows up often; each mover is a distinct object.
    const moversArb = fc
      .array(fc.integer({ min: -5, max: 5 }), { maxLength: 40 })
      .map((impacts) => impacts.map((impact, id) => ({ id, impact })));

    fc.assert(
      fc.property(moversArb, (movers) => {
        const { increase, decrease } = partitionMovers(movers);

        expect(increase.every((m) => m.impact > 0)).toBe(true);
        expect(decrease.every((m) => m.impact < 0)).toBe(true);

        // No mover appears in both groups; zero-impact movers appear in neither.
        const inIncrease = new Set(increase.map((m) => m.id));
        const inDecrease = new Set(decrease.map((m) => m.id));
        for (const m of movers) {
          const count = Number(inIncrease.has(m.id)) + Number(inDecrease.has(m.id));
          expect(count).toBe(m.impact === 0 ? 0 : 1);
        }

        // Each nonzero mover appears exactly once overall, with no duplicates or strangers.
        expect(increase.length + decrease.length).toBe(movers.filter((m) => m.impact !== 0).length);
      }),
      RUNS,
    );
  });
});
