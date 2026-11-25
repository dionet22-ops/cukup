import { describe, expect, it } from "vitest";

import { demoProfile } from "../test/bundle";
import { languageStore } from "./language";
import { profileStore } from "./profile";
import { acceptSwap, restoreSwap, skipSwap, swapsStore } from "./swaps";
import { wishlistStore } from "./wishlist";

describe("profile store", () => {
  it("persists and reloads the profile", () => {
    profileStore.set(demoProfile());
    profileStore.reload();
    expect(profileStore.get()?.laukSayurEnvelope).toBe(1300000);
    expect(JSON.parse(localStorage.getItem("cukup.profile.v1") ?? "null").foodBudget).toBe(3000000);
  });

  it("recovers from corrupted or invalid JSON", () => {
    localStorage.setItem("cukup.profile.v1", "{not json");
    profileStore.reload();
    expect(profileStore.get()).toBeNull();
    localStorage.setItem("cukup.profile.v1", JSON.stringify({ version: 1, adults: -1 }));
    profileStore.reload();
    expect(profileStore.get()).toBeNull();
  });
});

describe("language store", () => {
  it("defaults to Indonesian and rejects unknown values", () => {
    expect(languageStore.get()).toBe("id");
    localStorage.setItem("cukup.lang.v1", JSON.stringify("fr"));
    languageStore.reload();
    expect(languageStore.get()).toBe("id");
    languageStore.set("en");
    languageStore.reload();
    expect(languageStore.get()).toBe("en");
  });
});

describe("swap choices", () => {
  it("accept, skip and restore", () => {
    acceptSwap("telur_balado", "r1");
    expect(swapsStore.get().accepted).toEqual([{ recipeId: "telur_balado", ruleId: "r1" }]);
    skipSwap("telur_balado", "r1", "2026-11");
    expect(swapsStore.get().accepted).toEqual([]);
    expect(swapsStore.get().skipped).toEqual([{ recipeId: "telur_balado", ruleId: "r1", period: "2026-11" }]);
    restoreSwap("telur_balado", "r1");
    expect(swapsStore.get().skipped).toEqual([]);
  });
});

describe("wishlist", () => {
  it("drops invalid stored items", () => {
    localStorage.setItem("cukup.wishlist.v1", JSON.stringify([{ id: "a", name: "x", price: 1.5, createdAt: "2026-11-24" }]));
    wishlistStore.reload();
    expect(wishlistStore.get()).toEqual([]);
  });
});
