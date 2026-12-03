// Feature: polish-v2, Property 13: Meal label formatting is deterministic across the whole plan month
// **Validates: Requirements 9.1, 9.3**
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { formatMealLabel, type MealTime } from "./minggu";

const WEEKDAYS_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MEALS_ID: Record<MealTime, string> = {
  breakfast: "sarapan",
  lunch: "makan siang",
  dinner: "makan malam",
};
const MEALS: MealTime[] = ["breakfast", "lunch", "dinner"];

const monthArb = fc.record({
  year: fc.integer({ min: 2020, max: 2035 }),
  month: fc.integer({ min: 0, max: 11 }),
});

function lastDay(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

describe("Feature: polish-v2, Property 13", () => {
  it("is deterministic and ordered for every day of the month", () => {
    fc.assert(
      fc.property(monthArb, fc.constantFrom(...MEALS), ({ year, month }, meal) => {
        const last = lastDay(year, month);
        for (let day = 1; day <= last; day++) {
          const date = new Date(Date.UTC(year, month, day));
          const label = formatMealLabel(date, meal, "id");
          expect(formatMealLabel(date, meal, "id")).toBe(label);
          const expected = `${WEEKDAYS_ID[date.getUTCDay()]} ${day} ${MONTHS_ID[month]} · ${MEALS_ID[meal]}`;
          expect(label).toBe(expected);
          expect(label).not.toMatch(/Hari|slot/i);
        }
      }),
      { numRuns: 100 },
    );
  });

  it("gives distinct labels to distinct (day, meal) inputs within a month", () => {
    fc.assert(
      fc.property(monthArb, fc.constantFrom<"id" | "en">("id", "en"), ({ year, month }, lang) => {
        const seen = new Set<string>();
        let count = 0;
        const last = lastDay(year, month);
        for (let day = 1; day <= last; day++) {
          for (const meal of MEALS) {
            seen.add(formatMealLabel(new Date(Date.UTC(year, month, day)), meal, lang));
            count++;
          }
        }
        expect(seen.size).toBe(count);
      }),
      { numRuns: 100 },
    );
  });
});
