import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";

import { activeProfileStore, activeSwapsStore, activeWishlistStore, updateActiveOverrides } from "./activeSlot";
import { enterDemo, exitDemo, isDemoActiveStore, saveDemoSwaps } from "./demoSlot";
import { type Profile, profileStore } from "./profile";
import { swapsStore } from "./swaps";
import { wishlistStore } from "./wishlist";

const profile = (province: string, foodBudget: number): Profile => ({
  version: 1,
  province,
  adults: 2,
  children: 1,
  childFactorPermille: 500,
  foodBudget,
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

type Action =
  | { kind: "enterDemo"; budget: number }
  | { kind: "demoSwap"; recipe: string; rule: string }
  | { kind: "wishlist"; name: string; price: number }
  | { kind: "override"; commodity: string; price: number }
  | { kind: "profileEdit"; budget: number }
  | { kind: "exitDemo" }
  | { kind: "settingsDelete" };

const word = fc.stringMatching(/^[a-z]{1,8}$/);
const actionArb: fc.Arbitrary<Action> = fc.oneof(
  fc.record({ kind: fc.constant("enterDemo" as const), budget: fc.integer({ min: 1, max: 9_000_000 }) }),
  fc.record({ kind: fc.constant("demoSwap" as const), recipe: word, rule: word }),
  fc.record({ kind: fc.constant("wishlist" as const), name: word, price: fc.integer({ min: 0, max: 5_000_000 }) }),
  fc.record({ kind: fc.constant("override" as const), commodity: word, price: fc.integer({ min: 1, max: 500_000 }) }),
  fc.record({ kind: fc.constant("profileEdit" as const), budget: fc.integer({ min: 1, max: 9_000_000 }) }),
  fc.record({ kind: fc.constant("exitDemo" as const) }),
  fc.record({ kind: fc.constant("settingsDelete" as const) }),
);

function apply(action: Action, step: number): void {
  const demoOn = isDemoActiveStore.get();
  switch (action.kind) {
    case "enterDemo":
      enterDemo(profile("demo", action.budget));
      return;
    case "exitDemo":
    case "settingsDelete": // Settings in demo mode calls exitDemo (Settings.tsx)
      if (demoOn) exitDemo();
      return;
    default:
      // The UI only offers these actions through the active-slot hooks; with the demo
      // inactive they would target the personal slot, which this property does not cover.
      if (!demoOn) return;
  }
  if (action.kind === "demoSwap") {
    const next = { accepted: [...activeSwapsStore().get().accepted, { recipeId: action.recipe, ruleId: action.rule }], skipped: [] };
    saveDemoSwaps(next);
  } else if (action.kind === "wishlist") {
    activeWishlistStore().update((w) => [
      ...w,
      { id: `w${step}`, name: action.name, price: action.price, createdAt: "2026-11-01" },
    ]);
  } else if (action.kind === "override") {
    updateActiveOverrides((o) => ({ ...o, [action.commodity]: action.price }));
  } else if (action.kind === "profileEdit") {
    activeProfileStore().update((p) => (p ? { ...p, foodBudget: action.budget } : p));
  }
}

function personalSnapshot(): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key && !key.startsWith("cukup.demo.")) out[key] = localStorage.getItem(key);
  }
  return out;
}

describe("Property 15: Demo_Slot actions never alter Personal_Profile storage", () => {
  beforeEach(() => {
    localStorage.clear();
    exitDemo();
  });

  /** **Validates: Requirements 11.3, 11.4, 11.5, 11.7, 11.11** */
  it("leaves every personal key byte-identical across any action sequence", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { minLength: 0, maxLength: 50 }), (actions) => {
        localStorage.clear();
        exitDemo();
        profileStore.reload();
        swapsStore.reload();
        wishlistStore.reload();
        profileStore.set(profile("personal-fiktif", 2_500_000));
        swapsStore.set({ accepted: [{ recipeId: "p-recipe", ruleId: "p-rule" }], skipped: [] });
        wishlistStore.set([{ id: "p1", name: "personal item", price: 123_000, createdAt: "2026-10-01" }]);

        const before = personalSnapshot();
        actions.forEach((a, i) => apply(a, i));
        expect(personalSnapshot()).toEqual(before);

        exitDemo();
        expect(personalSnapshot()).toEqual(before);
      }),
      { numRuns: 100 },
    );
  });

  it("covers a sequence that edits demo overrides and profile", () => {
    profileStore.set(profile("personal-fiktif", 2_500_000));
    const before = personalSnapshot();
    enterDemo(profile("demo", 1_000_000));
    updateActiveOverrides((o) => ({ ...o, cabai: 50_000 }));
    activeProfileStore().update((p) => (p ? { ...p, foodBudget: 1 } : p));
    expect(personalSnapshot()).toEqual(before);
  });
});
