import { describe, expect, it } from "vitest";
import { buildMonthDays, daysInPeriod, formatDayTitle, formatMealLabel, isChanged } from "./minggu";

describe("formatMealLabel", () => {
  it("formats the Indonesian example", () => {
    expect(formatMealLabel("2026-11-02", "lunch", "id")).toBe("Sen 2 Nov · makan siang");
  });

  it("formats English and Date input", () => {
    expect(formatMealLabel(new Date(Date.UTC(2026, 10, 2)), "dinner", "en")).toBe("Mon 2 Nov · dinner");
  });

  it("covers days 29-31", () => {
    expect(formatMealLabel("2026-12-31", "breakfast", "id")).toBe("Kam 31 Des · sarapan");
    expect(formatMealLabel("2028-02-29", "lunch", "id")).toBe("Sel 29 Feb · makan siang");
    expect(formatMealLabel("2026-11-30", "dinner", "id")).toBe("Sen 30 Nov · makan malam");
  });

  it("rejects invalid dates", () => {
    expect(() => formatMealLabel("nope", "lunch", "id")).toThrow(RangeError);
  });
});

describe("isChanged", () => {
  it("is true only when ids differ", () => {
    expect(isChanged("a", "b")).toBe(true);
    expect(isChanged("a", "a")).toBe(false);
  });
});

describe("buildMonthDays (polish-v2 7.12)", () => {
  const slots = [
    { slot_index: 0, day: 0, recipe_id: "a" },
    { slot_index: 1, day: 0, recipe_id: "b2" },
    { slot_index: 2, day: 1, recipe_id: "a" },
  ];
  const changes = [{ action_id: "replace:1:b2", kind: "replace", slot_index: 1, recipe_id: "b" }];

  it("lists every date of the month, 28 to 31 days", () => {
    expect(daysInPeriod("2026-02")).toBe(28);
    expect(daysInPeriod("2028-02")).toBe(29);
    const days = buildMonthDays("2026-11", slots, 2, changes, new Set());
    expect(days).toHaveLength(30);
    expect(days[0]?.date).toBe("2026-11-01");
    expect(days[29]?.date).toBe("2026-11-30");
    expect(days[5]?.meals).toEqual([]);
    expect(days[0]?.meals.map((m) => m.mealTime)).toEqual(["lunch", "dinner"]);
  });

  it("marks a meal changed only when the replacement is accepted", () => {
    const off = buildMonthDays("2026-11", slots, 2, changes, new Set())[0]?.meals[1];
    expect(off && isChanged(off.activeRecipeId, off.baselineRecipeId)).toBe(false);
    expect(off?.activeRecipeId).toBe("b");
    const on = buildMonthDays("2026-11", slots, 2, changes, new Set(["replace:1:b2"]))[0]?.meals[1];
    expect(on && isChanged(on.activeRecipeId, on.baselineRecipeId)).toBe(true);
    expect(on?.activeRecipeId).toBe("b2");
  });

  it("formats the day title without a slot number", () => {
    expect(formatDayTitle("2026-11-02", "id")).toBe("Sen 2 Nov");
  });
});
