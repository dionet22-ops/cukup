/**
 * Meal schedule store (superapp-v1 Requirements 9.2, 9.5, 9.6, 9.9).
 *
 * `saved` is the Saved_Schedule and the only input of the Needs_List. `draft` is the
 * Draft_Schedule: every edit goes there until `saveDraft`. Both persist on the device, so a draft
 * survives a reload. The reducers are pure; the store only applies them.
 *
 * Personal and demo data use separate keys (`cukup.schedule.v1`, `cukup.demo.schedule.v1`).
 * `activeScheduleStore()` in `activeSlot.ts` picks the one for the active slot.
 */

import { z } from "zod";

import { addDays, daysBetween, isIsoDate, weekOf } from "../lib/week";
import { createStore } from "./store";

export const MEALS = ["pagi", "siang", "malam"] as const;
export type Meal = (typeof MEALS)[number];

export const MIN_PORTIONS = 1;
export const MAX_PORTIONS = 20;

export const slotSchema = z.object({
  date: z.string().refine(isIsoDate, "not an ISO date"),
  meal: z.enum(MEALS),
  recipeId: z.string().min(1),
  portions: z.number().int().min(MIN_PORTIONS).max(MAX_PORTIONS),
});
export type ScheduleSlot = z.infer<typeof slotSchema>;

const uniqueKeys = (slots: ScheduleSlot[]): boolean =>
  new Set(slots.map((s) => `${s.date}|${s.meal}`)).size === slots.length;

const slotList = z.array(slotSchema).refine(uniqueKeys, "duplicate (date, meal)");

export const scheduleStateSchema = z.object({
  saved: slotList,
  draft: slotList.nullable(),
  savedAt: z.string().nullable(),
});
export type ScheduleState = z.infer<typeof scheduleStateSchema>;

export const EMPTY_SCHEDULE: ScheduleState = { saved: [], draft: null, savedAt: null };

export const SCHEDULE_KEY = "cukup.schedule.v1";
export const DEMO_SCHEDULE_KEY = "cukup.demo.schedule.v1";

const validate = (raw: unknown): ScheduleState | null => {
  const parsed = scheduleStateSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
};

export const scheduleStore = createStore<ScheduleState>({ key: SCHEDULE_KEY, initial: EMPTY_SCHEDULE, validate });
export const demoScheduleStore = createStore<ScheduleState>({
  key: DEMO_SCHEDULE_KEY,
  initial: EMPTY_SCHEDULE,
  validate,
});

export const useSchedule = () => scheduleStore.use();

// --------------------------------------------------------------------------- pure helpers

const mealIndex = (meal: Meal): number => MEALS.indexOf(meal);

/** Sorted by date, then meal order. */
export function sortSlots(slots: readonly ScheduleSlot[]): ScheduleSlot[] {
  return [...slots].sort((a, b) => (a.date === b.date ? mealIndex(a.meal) - mealIndex(b.meal) : a.date < b.date ? -1 : 1));
}

const working = (state: ScheduleState): ScheduleSlot[] => state.draft ?? state.saved;

const withDraft = (state: ScheduleState, slots: readonly ScheduleSlot[]): ScheduleState => ({
  ...state,
  draft: sortSlots(slots),
});

const sameKey = (a: { date: string; meal: Meal }, b: { date: string; meal: Meal }): boolean =>
  a.date === b.date && a.meal === b.meal;

const validPortions = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= MIN_PORTIONS && n <= MAX_PORTIONS;

/** The slots to show: the draft when there is one, else the Saved_Schedule. */
export const visibleSlots = (state: ScheduleState): ScheduleSlot[] => working(state);

/** True when the draft exists and differs from the Saved_Schedule. */
export function isDirty(state: ScheduleState): boolean {
  if (state.draft === null) return false;
  const a = sortSlots(state.draft);
  const b = sortSlots(state.saved);
  return a.length !== b.length || a.some((s, i) => JSON.stringify(s) !== JSON.stringify(b[i]));
}

// --------------------------------------------------------------------------- reducers (draft only)

/** Put a dish in a (date, meal) slot of the draft, replacing what is there. Invalid input: unchanged. */
export function setSlot(state: ScheduleState, slot: ScheduleSlot): ScheduleState {
  if (!slotSchema.safeParse(slot).success) return state;
  const rest = working(state).filter((s) => !sameKey(s, slot));
  return withDraft(state, [...rest, { ...slot }]);
}

/** Change the portions of an existing draft slot. Unknown slot or invalid portions: unchanged. */
export function setPortions(state: ScheduleState, date: string, meal: Meal, portions: number): ScheduleState {
  if (!validPortions(portions)) return state;
  const slots = working(state);
  if (!slots.some((s) => sameKey(s, { date, meal }))) return state;
  return withDraft(
    state,
    slots.map((s) => (sameKey(s, { date, meal }) ? { ...s, portions } : s)),
  );
}

/** Clear a (date, meal) slot of the draft. */
export function removeSlot(state: ScheduleState, date: string, meal: Meal): ScheduleState {
  const slots = working(state);
  if (!slots.some((s) => sameKey(s, { date, meal }))) return state;
  return withDraft(
    state,
    slots.filter((s) => !sameKey(s, { date, meal })),
  );
}

/**
 * Copy every slot of the week that contains `fromDate` into the week that contains `toDate`,
 * keeping weekday and meal. The target week is replaced. Other weeks are untouched. A source week
 * without slots changes nothing.
 */
export function copyWeek(state: ScheduleState, fromDate: string, toDate: string): ScheduleState {
  if (!isIsoDate(fromDate) || !isIsoDate(toDate)) return state;
  const from = weekOf(fromDate);
  const to = weekOf(toDate);
  const fromStart = from[0];
  const toStart = to[0];
  if (fromStart === undefined || toStart === undefined) return state; // weekOf always returns 7 dates
  if (fromStart === toStart) return state;
  const shift = daysBetween(fromStart, toStart);
  const slots = working(state);
  const copied = slots.filter((s) => from.includes(s.date)).map((s) => ({ ...s, date: addDays(s.date, shift) }));
  if (copied.length === 0) return state; // nothing to copy: do not wipe the target week
  const kept = slots.filter((s) => !to.includes(s.date));
  return withDraft(state, [...kept, ...copied]);
}

/** Throw the draft away; the Saved_Schedule is untouched. */
export function discardDraft(state: ScheduleState): ScheduleState {
  return state.draft === null ? state : { ...state, draft: null };
}

/** Make the draft the Saved_Schedule. `nowIso` is passed in so the reducer stays pure. */
export function saveDraft(state: ScheduleState, nowIso: string): ScheduleState {
  if (state.draft === null) return state;
  return { saved: state.draft, draft: null, savedAt: nowIso };
}
