// Feature: superapp-v1, Property 17: Demo isolation
// **Validates: Requirements 16.10, 19.1, 19.2**
import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";

import { LISTING_STATUSES, nextStatus, publishListing, transition } from "../microapps/barangku/model";
import { demoProfile } from "../test/bundle";
import {
  activeBarangkuStore,
  activeKitchenBudgetStore,
  activeListingsStore,
  activeNeedsChecksStore,
  activeNeedsConfirmStore,
  activeOwnedStore,
  activePurchasesStore,
  activeScheduleStore,
  activeWishlistStore,
} from "./activeSlot";
import { DEMO_KEYS, enterDemo, exitDemo, isDemoActiveStore } from "./demoSlot";
import { kitchenBudgetStore } from "./kitchenBudget";
import { purchasesStore } from "./purchases";
import { profileStore } from "./profile";
import { scheduleStore } from "./schedule";
import { wishlistStore } from "./wishlist";
import { barangkuStore, listingsStore } from "../microapps/barangku/model";

type Op =
  | { kind: "enter" }
  | { kind: "exit" }
  | { kind: "schedule"; recipe: string; portions: number }
  | { kind: "saveDraft" }
  | { kind: "budget"; amount: number }
  | { kind: "purchase"; amount: number }
  | { kind: "wish"; price: number }
  | { kind: "check"; commodity: string }
  | { kind: "owned"; commodity: string }
  | { kind: "confirm" }
  | { kind: "item"; name: string }
  | { kind: "publish"; free: boolean; price: number }
  | { kind: "advance"; to: (typeof LISTING_STATUSES)[number] };

const word = fc.stringMatching(/^[a-z]{1,8}$/);
const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.constant({ kind: "enter" as const }),
  fc.constant({ kind: "exit" as const }),
  fc.record({ kind: fc.constant("schedule" as const), recipe: word, portions: fc.integer({ min: 1, max: 20 }) }),
  fc.constant({ kind: "saveDraft" as const }),
  fc.record({ kind: fc.constant("budget" as const), amount: fc.nat({ max: 9_000_000 }) }),
  fc.record({ kind: fc.constant("purchase" as const), amount: fc.nat({ max: 900_000 }) }),
  fc.record({ kind: fc.constant("wish" as const), price: fc.nat({ max: 5_000_000 }) }),
  fc.record({ kind: fc.constant("check" as const), commodity: word }),
  fc.record({ kind: fc.constant("owned" as const), commodity: word }),
  fc.constant({ kind: "confirm" as const }),
  fc.record({ kind: fc.constant("item" as const), name: word }),
  fc.record({ kind: fc.constant("publish" as const), free: fc.boolean(), price: fc.nat({ max: 5_000_000 }) }),
  fc.record({ kind: fc.constant("advance" as const), to: fc.constantFrom(...LISTING_STATUSES) }),
);

function apply(op: Op, step: number): void {
  if (op.kind === "enter") {
    enterDemo(demoProfile());
    return;
  }
  if (op.kind === "exit") {
    if (isDemoActiveStore.get()) exitDemo();
    return;
  }
  // The UI reaches these stores through the active-slot accessors, which only target the demo slot here.
  if (!isDemoActiveStore.get()) return;
  switch (op.kind) {
    case "schedule":
      activeScheduleStore().update((s) => ({
        ...s,
        draft: [{ date: "2026-11-02", meal: "siang", recipeId: op.recipe, portions: op.portions }],
      }));
      return;
    case "saveDraft":
      activeScheduleStore().update((s) => (s.draft ? { saved: s.draft, draft: null, savedAt: `t${step}` } : s));
      return;
    case "budget":
      activeKitchenBudgetStore().set({ periodStart: "2026-11-01", amountRp: op.amount });
      return;
    case "purchase":
      activePurchasesStore().update((p) => [...p, { id: `p${step}`, date: "2026-11-03", amountRp: op.amount }]);
      return;
    case "wish":
      activeWishlistStore().update((w) => [...w, { id: `w${step}`, name: "x", price: op.price, createdAt: "2026-11-01" }]);
      return;
    case "check":
      activeNeedsChecksStore().update((c) => ({ ...c, [`2026-11-02:${op.commodity}`]: true }));
      return;
    case "owned":
      activeOwnedStore().update((o) => [...o, `r|${op.commodity}`].sort());
      return;
    case "confirm":
      activeNeedsConfirmStore().set({ savedAt: "t", confirmed: true, owned: ["a"] });
      return;
    case "item":
      activeBarangkuStore().update((items) => [
        ...items,
        { id: `i${step}`, name: op.name, createdAt: "2026-11-01T00:00:00.000Z" },
      ]);
      return;
    case "publish": {
      const items = activeBarangkuStore().get();
      const target = items[items.length - 1];
      if (!target) return;
      const r = publishListing(
        activeListingsStore().get(),
        items,
        {
          itemId: target.id,
          kind: op.free ? "gratis" : "jual",
          priceText: String(op.price),
          condition: "baik",
          photoId: null,
        },
        `l${step}`,
      );
      if (r.ok) activeListingsStore().set(r.listings);
      return;
    }
    case "advance": {
      const first = activeListingsStore().get()[0];
      if (!first) return;
      const r = transition(activeListingsStore().get(), first.id, op.to);
      if (r.ok) activeListingsStore().set(r.listings);
      else expect(nextStatus(first.status)).not.toBe(op.to);
    }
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

describe("Property 17: Demo isolation across the new stores", () => {
  beforeEach(() => {
    localStorage.clear();
    exitDemo();
  });

  it("keeps every personal key byte-equal after any demo-slot operation sequence", () => {
    fc.assert(
      fc.property(fc.array(opArb, { maxLength: 50 }), (ops) => {
        localStorage.clear();
        exitDemo();
        profileStore.set(demoProfile());
        scheduleStore.set({
          saved: [{ date: "2026-10-05", meal: "pagi", recipeId: "personal-fiktif", portions: 2 }],
          draft: null,
          savedAt: "personal",
        });
        kitchenBudgetStore.set({ periodStart: "2026-10-01", amountRp: 2_000_000 });
        purchasesStore.set([{ id: "pp", date: "2026-10-06", amountRp: 40_000 }]);
        wishlistStore.set([{ id: "pw", name: "personal", price: 80_000, createdAt: "2026-10-01" }]);
        barangkuStore.set([{ id: "pi", name: "Personal item", createdAt: "2026-10-01T00:00:00.000Z" }]);
        listingsStore.set([
          { id: "pl", itemId: "pi", kind: "gratis", priceRp: null, condition: "baik", photoId: null, status: "terbit" },
        ]);

        const before = personalSnapshot();
        ops.forEach((op, i) => apply(op, i));
        expect(personalSnapshot()).toEqual(before);

        if (isDemoActiveStore.get()) exitDemo();
        expect(personalSnapshot()).toEqual(before);
      }),
      { numRuns: 100 },
    );
  });

  it("exiting the demo removes the demo Barangku and Listing keys", () => {
    expect(enterDemo(demoProfile()).ok).toBe(true);
    activeBarangkuStore().set([{ id: "d", name: "Kursi", createdAt: "2026-11-01T00:00:00.000Z" }]);
    activeListingsStore().set([
      { id: "l", itemId: "d", kind: "jual", priceRp: 1000, condition: "baik", photoId: null, status: "terbit" },
    ]);
    expect(localStorage.getItem(DEMO_KEYS.barangku)).not.toBeNull();
    expect(localStorage.getItem(DEMO_KEYS.listings)).not.toBeNull();
    exitDemo();
    expect(localStorage.getItem(DEMO_KEYS.barangku)).toBeNull();
    expect(localStorage.getItem(DEMO_KEYS.listings)).toBeNull();
    expect(barangkuStore.get()).toEqual([]);
  });
});
