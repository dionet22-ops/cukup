import { describe, expect, it } from "vitest";

import { addDays, daysBetween, isIsoDate, shiftWeek, weekOf, weekStartOf, weekdayIndex } from "./week";

describe("week helpers", () => {
  it("returns Monday to Sunday for a midweek date", () => {
    expect(weekOf("2026-11-24")).toEqual([
      "2026-11-23",
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
    ]);
  });

  it("keeps a Monday and a Sunday in their own week", () => {
    expect(weekStartOf("2026-11-23")).toBe("2026-11-23");
    expect(weekStartOf("2026-11-29")).toBe("2026-11-23");
    expect(weekdayIndex("2026-11-23")).toBe(0);
    expect(weekdayIndex("2026-11-29")).toBe(6);
  });

  it("crosses a year boundary", () => {
    expect(weekOf("2026-12-31")[0]).toBe("2026-12-28");
    expect(weekOf("2026-12-31")[6]).toBe("2027-01-03");
  });

  it("handles leap days", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2024-02-29", 1)).toBe("2024-03-01");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(weekStartOf("2024-02-29")).toBe("2024-02-26");
  });

  it("shifts by whole weeks and keeps the weekday", () => {
    expect(shiftWeek("2026-11-24", 1)).toBe("2026-12-01");
    expect(shiftWeek("2026-11-24", -1)).toBe("2026-11-17");
    expect(daysBetween("2026-11-23", "2026-12-07")).toBe(14);
  });

  it("does not depend on the time zone or the system clock", () => {
    // No Date object is involved, so a DST change day behaves like any other day.
    expect(addDays("2026-03-29", 1)).toBe("2026-03-30");
    expect(addDays("2026-10-25", 1)).toBe("2026-10-26");
  });

  it("validates ISO dates", () => {
    expect(isIsoDate("2026-11-24")).toBe(true);
    for (const bad of ["2026-02-30", "2026-13-01", "2026-1-1", "24-11-2026", "", "2026-11-24T00:00"]) {
      expect(isIsoDate(bad)).toBe(false);
    }
    expect(isIsoDate(20261124)).toBe(false);
    expect(() => weekOf("2026-02-30")).toThrow(RangeError);
  });
});
