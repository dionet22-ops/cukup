import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEMO_KEYS,
  demoErrorStore,
  demoProfileStore,
  saveDemoSwaps,
  demoSwapsStore,
  demoWishlistStore,
  enterDemo,
  exitDemo,
  isDemoActiveStore,
} from "./demoSlot";
import type { Profile } from "./profile";
import { profileStore } from "./profile";
import { swapsStore } from "./swaps";

const fictional = (province: string): Profile => ({
  version: 1,
  province,
  adults: 2,
  children: 1,
  childFactorPermille: 500,
  foodBudget: 1_000_000,
  laukSayurEnvelope: 400_000,
  favoriteRecipeIds: ["a"],
  income: null,
  installments: null,
  workHoursPerMonth: 173,
  periodPrev: "2026-09",
  periodNow: "2026-10",
  plan: { days: 28, slotsPerDay: 2, maxPerWeek: 3, staples: [] },
  overrides: {},
});

describe("demoSlot", () => {
  beforeEach(() => {
    localStorage.clear();
    exitDemo();
    profileStore.reload();
    swapsStore.reload();
  });

  it("enterDemo writes only cukup.demo.* keys and leaves personal storage unchanged", () => {
    profileStore.set(fictional("personal"));
    const before = localStorage.getItem("cukup.profile.v1");
    enterDemo(fictional("demo"));
    demoSwapsStore.set({ accepted: [{ recipeId: "r", ruleId: "x" }], skipped: [] });
    demoWishlistStore.set([{ id: "1", name: "w", price: 10, createdAt: "2026-11-01" }]);

    expect(isDemoActiveStore.get()).toBe(true);
    expect(demoProfileStore.get()?.province).toBe("demo");
    expect(localStorage.getItem("cukup.profile.v1")).toBe(before);
    expect(localStorage.getItem("cukup.swaps.v1")).toBeNull();
    expect(localStorage.getItem("cukup.wishlist.v1")).toBeNull();
    expect(localStorage.getItem(DEMO_KEYS.profile)).not.toBeNull();
  });

  it("enterDemo reports a write failure, stays inactive and leaves personal storage unchanged", () => {
    profileStore.set(fictional("personal"));
    const before = localStorage.getItem("cukup.profile.v1");
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    let result;
    try {
      result = enterDemo(fictional("demo"));
    } finally {
      spy.mockRestore();
    }

    expect(result).toEqual({ ok: false, errorKey: "demoError.write" });
    expect(demoErrorStore.get()).toBe("demoError.write");
    expect(isDemoActiveStore.get()).toBe(false);
    expect(demoProfileStore.get()).toBeNull();
    expect(localStorage.getItem("cukup.profile.v1")).toBe(before);
    for (const key of Object.values(DEMO_KEYS)) expect(localStorage.getItem(key)).toBeNull();
  });

  it("saveDemoSwaps reports a failure and keeps the previous demo choices", () => {
    expect(enterDemo(fictional("demo"))).toEqual({ ok: true });
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    let result;
    try {
      result = saveDemoSwaps({ accepted: [{ recipeId: "r", ruleId: "x" }], skipped: [] });
    } finally {
      spy.mockRestore();
    }
    expect(result.ok).toBe(false);
    expect(demoSwapsStore.get().accepted).toEqual([]);
    expect(isDemoActiveStore.get()).toBe(true);
  });

  it("exitDemo discards every demo key and keeps personal storage", () => {
    profileStore.set(fictional("personal"));
    const before = localStorage.getItem("cukup.profile.v1");
    enterDemo(fictional("demo"));
    exitDemo();

    expect(isDemoActiveStore.get()).toBe(false);
    expect(demoProfileStore.get()).toBeNull();
    for (const key of Object.values(DEMO_KEYS)) expect(localStorage.getItem(key)).toBeNull();
    expect(localStorage.getItem("cukup.profile.v1")).toBe(before);
  });
});
