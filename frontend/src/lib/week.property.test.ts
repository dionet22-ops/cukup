import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { addDays, isIsoDate, shiftWeek, weekdayIndex, weekOf } from "./week";

const RUNS = { numRuns: 200 };

/** Any real date from 1900-01-01 to about 2200, built from a day offset (no Date, no time zone). */
const dateArb = fc.integer({ min: -25_000, max: 80_000 }).map((n) => addDays("1970-01-01", n));

/** Element access that throws instead of returning undefined (noUncheckedIndexedAccess). */
function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`no element at index ${index}`);
  return item;
}

/** Independent oracle: weekday Monday=0 from UTC Date. */
const oracleWeekday = (iso: string): number => (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;

// Feature: superapp-v1, Property 12: Week calendar
// For any date, weekOf(date) returns seven consecutive dates Monday to Sunday that contain the date.
// Moving to the next week and back returns the same week.
// **Validates: Requirements 7.1, 7.4**
describe("Property 12: Week calendar", () => {
  it("returns seven consecutive days, Monday to Sunday, containing the date", () => {
    fc.assert(
      fc.property(dateArb, (date) => {
        const week = weekOf(date);
        expect(week).toHaveLength(7);
        expect(week.every(isIsoDate)).toBe(true);
        expect(week).toContain(date);
        expect(week.map(oracleWeekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
        week.forEach((d, i) => {
          if (i > 0) expect(d).toBe(addDays(at(week, i - 1), 1));
        });
        expect(weekdayIndex(date)).toBe(oracleWeekday(date));
      }),
      RUNS,
    );
  });

  it("maps every date of a week to the same week, so each date is in exactly one week", () => {
    fc.assert(
      fc.property(dateArb, (date) => {
        const week = weekOf(date);
        for (const d of week) expect(weekOf(d)).toEqual(week);
        // The neighbouring weeks share no date with this one.
        const other = new Set([...weekOf(addDays(date, 7)), ...weekOf(addDays(date, -7))]);
        expect(week.some((d) => other.has(d))).toBe(false);
      }),
      RUNS,
    );
  });

  it("is idempotent: weekOf of the Monday gives the same week", () => {
    fc.assert(
      fc.property(dateArb, (date) => {
        const week = weekOf(date);
        expect(weekOf(at(week, 0))).toEqual(week);
        expect(weekOf(at(week, 6))).toEqual(week);
      }),
      RUNS,
    );
  });

  it("moving to the next week and back returns the same week", () => {
    fc.assert(
      fc.property(dateArb, fc.integer({ min: -60, max: 60 }), (date, k) => {
        expect(weekOf(shiftWeek(shiftWeek(date, k), -k))).toEqual(weekOf(date));
        expect(weekdayIndex(shiftWeek(date, k))).toBe(weekdayIndex(date));
        expect(at(weekOf(shiftWeek(date, 1)), 0)).toBe(addDays(at(weekOf(date), 0), 7));
      }),
      RUNS,
    );
  });

  it("handles month, year and leap-day boundaries", () => {
    const boundary = fc.constantFrom(
      "2024-02-29",
      "2024-02-28",
      "2024-03-01",
      "2023-02-28",
      "2023-03-01",
      "2100-02-28",
      "2100-03-01",
      "2000-02-29",
      "2025-12-31",
      "2026-01-01",
      "2026-12-31",
      "2027-01-01",
    );
    fc.assert(
      fc.property(boundary, fc.integer({ min: -3, max: 3 }), (anchor, offset) => {
        const date = addDays(anchor, offset);
        const week = weekOf(date);
        expect(week.map(oracleWeekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
        expect(week).toContain(date);
        expect(week.every(isIsoDate)).toBe(true);
        expect(new Set(week).size).toBe(7);
        expect(week.map((d) => addDays(d, 1))).toEqual([...week.slice(1), addDays(at(week, 6), 1)]);
      }),
      RUNS,
    );
    // Concrete crossings.
    expect(weekOf("2024-02-29")).toEqual([
      "2024-02-26",
      "2024-02-27",
      "2024-02-28",
      "2024-02-29",
      "2024-03-01",
      "2024-03-02",
      "2024-03-03",
    ]);
    expect(at(weekOf("2026-01-01"), 0)).toBe("2025-12-29");
  });
});
