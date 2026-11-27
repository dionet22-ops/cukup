/** Pure helpers for the Minggu menu list (polish-v2 Requirement 9.1-9.6). */
import type { Lang } from "./format";

export type MealTime = "breakfast" | "lunch" | "dinner";

const WEEKDAYS: Record<Lang, readonly string[]> = {
  id: ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

const MONTHS: Record<Lang, readonly string[]> = {
  id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

const MEAL_NAMES: Record<Lang, Record<MealTime, string>> = {
  id: { breakfast: "sarapan", lunch: "makan siang", dinner: "makan malam" },
  en: { breakfast: "breakfast", lunch: "lunch", dinner: "dinner" },
};

/** Calendar date as a `Date` (read in UTC, so the label never shifts with the time zone) or "YYYY-MM-DD". */
export type MealDate = Date | string;

function parts(date: MealDate): { weekday: number; day: number; month: number } {
  if (typeof date === "string") {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
    if (!m) throw new RangeError(`Invalid date: ${date}`);
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return { weekday: d.getUTCDay(), day: d.getUTCDate(), month: d.getUTCMonth() };
  }
  if (Number.isNaN(date.getTime())) throw new RangeError("Invalid date");
  return { weekday: date.getUTCDay(), day: date.getUTCDate(), month: date.getUTCMonth() };
}

/** "Sen 2 Nov · makan siang" (id) / "Mon 2 Nov · lunch" (en). */
export function formatMealLabel(date: MealDate, mealTime: MealTime, lang: Lang): string {
  const { weekday, day, month } = parts(date);
  return `${WEEKDAYS[lang][weekday]} ${day} ${MONTHS[lang][month]} · ${MEAL_NAMES[lang][mealTime]}`;
}

/** "Sen 2 Nov" (id) / "Mon 2 Nov" (en): the date part of the meal label. */
export function formatDayTitle(date: MealDate, lang: Lang): string {
  const { weekday, day, month } = parts(date);
  return `${WEEKDAYS[lang][weekday]} ${day} ${MONTHS[lang][month]}`;
}

/** Number of calendar days in a "YYYY-MM" period (28..31). Throws RangeError on a bad period. */
export function daysInPeriod(period: string): number {
  const m = /^(\d{4})-(\d{2})$/.exec(period);
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw new RangeError(`Invalid period: ${period}`);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
}

/** Meal time names for a day with `slotsPerDay` meals, in slot order. */
export function mealTimesFor(slotsPerDay: number): MealTime[] {
  if (slotsPerDay <= 1) return ["lunch"];
  if (slotsPerDay === 2) return ["lunch", "dinner"];
  return ["breakfast", "lunch", "dinner"];
}

export type MealSlotInput = { slot_index: number; day: number; recipe_id: string };
export type MealChangeInput = {
  action_id: string;
  kind: string;
  slot_index: number | null;
  recipe_id: string | null;
};
export type MonthMeal = {
  slotIndex: number;
  mealTime: MealTime;
  /** Dish of the baseline plan for this slot. */
  baselineRecipeId: string;
  /** Dish of the Active_Plan (accepted replacements applied). */
  activeRecipeId: string;
};
export type MonthDay = { date: string; meals: MonthMeal[] };

/**
 * Every calendar date of the plan month (1..last day), each with its meals.
 * Engine slots hold the plan with all suggestions applied; a replacement the user has not accepted
 * reverts to the baseline dish (the change's `recipe_id`).
 */
export function buildMonthDays(
  period: string,
  slots: readonly MealSlotInput[],
  slotsPerDay: number,
  changes: readonly MealChangeInput[],
  acceptedActionIds: ReadonlySet<string>,
): MonthDay[] {
  const count = daysInPeriod(period);
  const times = mealTimesFor(slotsPerDay);
  const baselineBySlot = new Map<number, { baseline: string; accepted: boolean }>();
  for (const c of changes) {
    if (c.kind === "replace" && c.slot_index != null && c.recipe_id) {
      baselineBySlot.set(c.slot_index, { baseline: c.recipe_id, accepted: acceptedActionIds.has(c.action_id) });
    }
  }
  const byDay = new Map<number, MealSlotInput[]>();
  for (const s of [...slots].sort((a, b) => a.slot_index - b.slot_index)) {
    const g = byDay.get(s.day);
    if (g) g.push(s);
    else byDay.set(s.day, [s]);
  }
  const [y, mo] = period.split("-");
  const days: MonthDay[] = [];
  for (let d = 0; d < count; d++) {
    const meals = (byDay.get(d) ?? []).map((s, i): MonthMeal => {
      const rep = baselineBySlot.get(s.slot_index);
      const baseline = rep ? rep.baseline : s.recipe_id;
      return {
        slotIndex: s.slot_index,
        mealTime: times[i % times.length] as MealTime,
        baselineRecipeId: baseline,
        activeRecipeId: rep && !rep.accepted ? baseline : s.recipe_id,
      };
    });
    days.push({ date: `${y}-${mo}-${String(d + 1).padStart(2, "0")}`, meals });
  }
  return days;
}

/** True iff the active dish differs from the baseline dish ("diubah" marker). */
export function isChanged(activeRecipeId: string, baselineRecipeId: string): boolean {
  return activeRecipeId !== baselineRecipeId;
}
