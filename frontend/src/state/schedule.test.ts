import { describe, expect, it } from "vitest";

import { activeScheduleStore } from "./activeSlot";
import { DEMO_KEYS, enterDemo, exitDemo, isDemoActiveStore } from "./demoSlot";
import {
  EMPTY_SCHEDULE,
  type ScheduleSlot,
  type ScheduleState,
  copyWeek,
  demoScheduleStore,
  discardDraft,
  isDirty,
  removeSlot,
  saveDraft,
  scheduleStore,
  setPortions,
  setSlot,
} from "./schedule";
import { demoProfile } from "../test/bundle";

const slot = (date: string, meal: ScheduleSlot["meal"], recipeId = "telur_balado", portions = 1): ScheduleSlot => ({
  date,
  meal,
  recipeId,
  portions,
});

const saved: ScheduleState = {
  saved: [slot("2026-11-23", "siang"), slot("2026-11-24", "malam", "sayur_asam", 2)],
  draft: null,
  savedAt: "2026-11-22T10:00:00.000Z",
};

describe("schedule reducers", () => {
  it("setSlot writes to the draft only and replaces the same (date, meal)", () => {
    const next = setSlot(saved, slot("2026-11-23", "siang", "lodeh", 3));
    expect(next.saved).toEqual(saved.saved);
    expect(next.draft).toEqual([slot("2026-11-23", "siang", "lodeh", 3), slot("2026-11-24", "malam", "sayur_asam", 2)]);
    expect(isDirty(next)).toBe(true);
  });

  it("keeps the draft sorted by date and meal order", () => {
    const next = setSlot(setSlot(EMPTY_SCHEDULE, slot("2026-11-24", "malam")), slot("2026-11-24", "pagi"));
    expect(next.draft?.map((s) => s.meal)).toEqual(["pagi", "malam"]);
  });

  it("ignores invalid slots", () => {
    expect(setSlot(saved, slot("2026-02-30", "pagi"))).toBe(saved);
    expect(setSlot(saved, slot("2026-11-23", "pagi", "x", 0))).toBe(saved);
    expect(setSlot(saved, slot("2026-11-23", "pagi", "x", 21))).toBe(saved);
    expect(setSlot(saved, slot("2026-11-23", "pagi", "x", 1.5))).toBe(saved);
  });

  it("setPortions changes an existing slot and ignores unknown slots or bad values", () => {
    const next = setPortions(saved, "2026-11-23", "siang", 4);
    expect(next.draft?.[0]?.portions).toBe(4);
    expect(setPortions(saved, "2026-11-25", "siang", 4)).toBe(saved);
    expect(setPortions(saved, "2026-11-23", "siang", 0)).toBe(saved);
  });

  it("removeSlot clears a slot of the draft", () => {
    const next = removeSlot(saved, "2026-11-23", "siang");
    expect(next.draft).toEqual([saved.saved[1]]);
    expect(next.saved).toEqual(saved.saved);
    expect(removeSlot(saved, "2026-11-25", "pagi")).toBe(saved);
  });

  it("copyWeek copies into the target week, keeping weekday and meal, and replaces it", () => {
    const base: ScheduleState = {
      ...saved,
      saved: [...saved.saved, slot("2026-11-30", "pagi", "old")],
    };
    const next = copyWeek(base, "2026-11-25", "2026-12-02");
    expect(next.draft).toEqual([
      slot("2026-11-23", "siang"),
      slot("2026-11-24", "malam", "sayur_asam", 2),
      slot("2026-11-30", "siang"),
      slot("2026-12-01", "malam", "sayur_asam", 2),
    ]);
    expect(next.saved).toEqual(base.saved);
  });

  it("copyWeek does nothing for the same week, an empty source or a bad date", () => {
    expect(copyWeek(saved, "2026-11-25", "2026-11-27")).toBe(saved);
    expect(copyWeek(saved, "2026-12-07", "2026-12-14")).toBe(saved);
    expect(copyWeek(saved, "nope", "2026-12-14")).toBe(saved);
  });

  it("discardDraft restores the saved view", () => {
    const edited = setSlot(saved, slot("2026-11-25", "pagi"));
    const next = discardDraft(edited);
    expect(next.draft).toBeNull();
    expect(next.saved).toEqual(saved.saved);
    expect(discardDraft(saved)).toBe(saved);
  });

  it("saveDraft promotes the draft and records the time", () => {
    const edited = setSlot(saved, slot("2026-11-25", "pagi"));
    const next = saveDraft(edited, "2026-11-23T08:00:00.000Z");
    expect(next.saved).toEqual(edited.draft);
    expect(next.draft).toBeNull();
    expect(next.savedAt).toBe("2026-11-23T08:00:00.000Z");
    expect(saveDraft(saved, "x")).toBe(saved);
  });

  it("does not mutate its input", () => {
    const frozen = JSON.stringify(saved);
    setSlot(saved, slot("2026-11-25", "pagi"));
    copyWeek(saved, "2026-11-25", "2026-12-02");
    expect(JSON.stringify(saved)).toBe(frozen);
  });
});

describe("schedule store", () => {
  it("persists the draft across a reload", () => {
    scheduleStore.set(setSlot(saved, slot("2026-11-25", "pagi", "lodeh", 2)));
    scheduleStore.reload();
    expect(scheduleStore.get().draft).toHaveLength(3);
    expect(scheduleStore.get().saved).toEqual(saved.saved);
    expect(localStorage.getItem("cukup.schedule.v1")).not.toBeNull();
  });

  it("falls back to empty on corrupt or invalid stored data", () => {
    localStorage.setItem("cukup.schedule.v1", "{bad");
    scheduleStore.reload();
    expect(scheduleStore.get()).toEqual(EMPTY_SCHEDULE);
    const duplicate = { saved: [slot("2026-11-23", "pagi"), slot("2026-11-23", "pagi")], draft: null, savedAt: null };
    localStorage.setItem("cukup.schedule.v1", JSON.stringify(duplicate));
    scheduleStore.reload();
    expect(scheduleStore.get()).toEqual(EMPTY_SCHEDULE);
  });

  it("keeps demo and personal data separate", () => {
    scheduleStore.set(saved);
    const before = localStorage.getItem("cukup.schedule.v1");
    expect(enterDemo(demoProfile()).ok).toBe(true);
    expect(isDemoActiveStore.get()).toBe(true);
    expect(activeScheduleStore()).toBe(demoScheduleStore);
    activeScheduleStore().update((s) => setSlot(s, slot("2026-11-25", "pagi")));
    expect(localStorage.getItem(DEMO_KEYS.schedule)).not.toBeNull();
    expect(localStorage.getItem("cukup.schedule.v1")).toBe(before);
    exitDemo();
    expect(localStorage.getItem(DEMO_KEYS.schedule)).toBeNull();
    expect(demoScheduleStore.get()).toEqual(EMPTY_SCHEDULE);
    expect(activeScheduleStore()).toBe(scheduleStore);
    expect(scheduleStore.get()).toEqual(saved);
  });
});
