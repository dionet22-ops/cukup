import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";

import { addDays } from "../lib/week";
import {
  EMPTY_SCHEDULE,
  MEALS,
  type ScheduleSlot,
  type ScheduleState,
  copyWeek,
  discardDraft,
  removeSlot,
  saveDraft,
  scheduleStateSchema,
  scheduleStore,
  setPortions,
  setSlot,
  sortSlots,
} from "./schedule";

const RUNS = { numRuns: 150 };

const dateArb = fc.integer({ min: 0, max: 40 }).map((n) => addDays("2026-02-20", n)); // crosses month ends
const mealArb = fc.constantFrom(...MEALS);
const slotArb: fc.Arbitrary<ScheduleSlot> = fc.record({
  date: dateArb,
  meal: mealArb,
  recipeId: fc.stringMatching(/^[a-z]{1,6}$/),
  portions: fc.integer({ min: 1, max: 20 }),
});

const uniqueSlots = fc
  .array(slotArb, { maxLength: 12 })
  .map((slots) => sortSlots([...new Map(slots.map((s) => [`${s.date}|${s.meal}`, s])).values()]));

type Edit =
  | { kind: "set"; slot: ScheduleSlot }
  | { kind: "portions"; date: string; meal: (typeof MEALS)[number]; portions: number }
  | { kind: "remove"; date: string; meal: (typeof MEALS)[number] }
  | { kind: "copy"; from: string; to: string };

const editArb: fc.Arbitrary<Edit> = fc.oneof(
  slotArb.map((slot) => ({ kind: "set" as const, slot })),
  fc.record({
    kind: fc.constant("portions" as const),
    date: dateArb,
    meal: mealArb,
    portions: fc.integer({ min: -2, max: 25 }), // includes invalid values on purpose
  }),
  fc.record({ kind: fc.constant("remove" as const), date: dateArb, meal: mealArb }),
  fc.record({ kind: fc.constant("copy" as const), from: dateArb, to: dateArb }),
);

const applyEdit = (state: ScheduleState, e: Edit): ScheduleState => {
  switch (e.kind) {
    case "set":
      return setSlot(state, e.slot);
    case "portions":
      return setPortions(state, e.date, e.meal, e.portions);
    case "remove":
      return removeSlot(state, e.date, e.meal);
    case "copy":
      return copyWeek(state, e.from, e.to);
  }
};

const stateArb: fc.Arbitrary<ScheduleState> = fc.record({
  saved: uniqueSlots,
  draft: fc.constant(null),
  savedAt: fc.constantFrom(null, "2026-02-20T08:00:00.000Z"),
});

const NOW = "2026-03-01T10:00:00.000Z";

beforeEach(() => {
  scheduleStore.set(EMPTY_SCHEDULE);
});

// Feature: superapp-v1, Property 8: Draft isolation
// For any sequence of draft edits (set, portions, remove, copy week, discard), the Saved_Schedule
// and the Needs_List query input are unchanged. After saveDraft, saved equals the last draft and
// draft is null.
// **Validates: Requirements 9.4, 9.5, 9.6**
describe("Property 8: Draft isolation", () => {
  it("draft edits never change saved or savedAt", () => {
    fc.assert(
      fc.property(stateArb, fc.array(editArb, { maxLength: 15 }), (start, edits) => {
        const before = structuredClone(start);
        let state = start;
        for (const e of edits) {
          state = applyEdit(state, e);
          expect(state.saved).toEqual(before.saved);
          expect(state.savedAt).toBe(before.savedAt);
        }
        expect(start).toEqual(before); // reducers do not mutate their input
        expect(scheduleStateSchema.safeParse(state).success).toBe(true);
      }),
      RUNS,
    );
  });

  it("discardDraft restores the state before editing", () => {
    fc.assert(
      fc.property(stateArb, fc.array(editArb, { maxLength: 15 }), (start, edits) => {
        const edited = edits.reduce(applyEdit, start);
        expect(discardDraft(edited)).toEqual(start);
      }),
      RUNS,
    );
  });

  it("saveDraft makes saved equal the last draft and clears the draft", () => {
    fc.assert(
      fc.property(stateArb, fc.array(editArb, { minLength: 1, maxLength: 15 }), (start, edits) => {
        const edited = edits.reduce(applyEdit, start);
        const saved = saveDraft(edited, NOW);
        if (edited.draft === null) {
          expect(saved).toEqual(edited); // every edit was a no-op
          return;
        }
        expect(saved.saved).toEqual(edited.draft);
        expect(saved.draft).toBeNull();
        expect(saved.savedAt).toBe(NOW);
      }),
      RUNS,
    );
  });

  it("a persisted draft survives a reload and still leaves saved unchanged", () => {
    fc.assert(
      fc.property(stateArb, fc.array(editArb, { maxLength: 15 }), (start, edits) => {
        const edited = edits.reduce(applyEdit, start);
        scheduleStore.set(edited);
        scheduleStore.reload();
        expect(scheduleStore.get()).toEqual(edited);
        expect(scheduleStore.get().saved).toEqual(start.saved);
      }),
      RUNS,
    );
  });
});
