// Feature: superapp-v1, Property 16: Listing never becomes money
// **Validates: Requirements 16.6, 16.8**
import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";

import metricCardsSource from "../../components/MetricCards.tsx?raw";
import metricsSource from "../../lib/metrics.ts?raw";
import moneyCardSource from "../../lib/moneyCard.ts?raw";
import { activeListingsStore } from "../../state/activeSlot";
import kitchenBudgetSource from "../../state/kitchenBudget.ts?raw";
import purchasesSource from "../../state/purchases.ts?raw";
import wishlistSource from "../../state/wishlist.ts?raw";
import { kitchenBudgetStore } from "../../state/kitchenBudget";
import { purchasesStore } from "../../state/purchases";
import { countedSavings, wishlistStore } from "../../state/wishlist";
import dompetSource from "../dompet/Dompet.tsx?raw";
import {
  type BarangkuItem,
  type Listing,
  type ListingStatus,
  LISTING_STATUSES,
  isActive,
  listingSchema,
  nextStatus,
  publishListing,
  transition,
} from "./model";

type Op =
  | { op: "publish"; item: number; kind: "jual" | "gratis"; priceText: string }
  | { op: "move"; listing: number; to: ListingStatus };

const ITEM_COUNT = 3;
const items: BarangkuItem[] = Array.from({ length: ITEM_COUNT }, (_, i) => ({
  id: `i${i}`,
  name: `Barang ${i}`,
  createdAt: "2026-11-01T00:00:00.000Z",
}));

const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.record({
    op: fc.constant("publish" as const),
    item: fc.integer({ min: 0, max: ITEM_COUNT }), // ITEM_COUNT = an unknown item
    kind: fc.constantFrom("jual" as const, "gratis" as const),
    priceText: fc.oneof(fc.nat({ max: 5_000_000 }).map(String), fc.constantFrom("", "1.5", "-3", "abc", "Rp 5")),
  }),
  fc.record({
    op: fc.constant("move" as const),
    listing: fc.integer({ min: 0, max: 20 }),
    to: fc.constantFrom(...LISTING_STATUSES),
  }),
);

function run(ops: readonly Op[]): { listings: Listing[] } {
  let listings: Listing[] = [];
  ops.forEach((o, step) => {
    if (o.op === "publish") {
      const r = publishListing(
        listings,
        items,
        { itemId: `i${o.item}`, kind: o.kind, priceText: o.priceText, condition: "baik", photoId: null },
        `l${step}`,
      );
      if (r.ok) listings = r.listings;
      return;
    }
    const target = listings[o.listing % (listings.length || 1)];
    if (!target) return;
    const before = target.status;
    const r = transition(listings, target.id, o.to);
    if (r.ok) {
      // Only the next status is ever accepted.
      expect(nextStatus(before)).toBe(o.to);
      listings = r.listings;
    } else {
      expect(nextStatus(before)).not.toBe(o.to);
    }
  });
  return { listings };
}

describe("Property 16: Listing never becomes money", () => {
  it("only terbit -> dipesan -> diserahkan happens, with at most one active listing per item", () => {
    fc.assert(
      fc.property(fc.array(opArb, { maxLength: 60 }), (ops) => {
        const { listings } = run(ops);
        for (const l of listings) expect(listingSchema.safeParse(l).success).toBe(true);
        for (const it of items) {
          const active = listings.filter((l) => l.itemId === it.id && isActive(l));
          expect(active.length).toBeLessThanOrEqual(1);
          expect(listings.filter((l) => l.itemId === it.id && l.status === "dipesan").length).toBeLessThanOrEqual(1);
        }
        for (const l of listings) {
          expect(l.kind === "gratis" ? l.priceRp === null : Number.isSafeInteger(l.priceRp)).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
  });

  it("a transition leaves every other listing and every listing field except status unchanged", () => {
    fc.assert(
      fc.property(fc.array(opArb, { maxLength: 40 }), fc.constantFrom(...LISTING_STATUSES), (ops, to) => {
        const { listings } = run(ops);
        const target = listings[0];
        if (!target) return;
        const r = transition(listings, target.id, to);
        if (!r.ok) return;
        expect(r.listings).toHaveLength(listings.length);
        r.listings.forEach((l, i) => {
          const old = listings[i];
          if (!old) throw new Error("length mismatch");
          if (old.id === target.id) expect({ ...l, status: old.status }).toEqual(old);
          else expect(l).toEqual(old);
        });
      }),
      { numRuns: 100 },
    );
  });

  describe("no listing value reaches Uang or any savings input", () => {
    beforeEach(() => {
      localStorage.clear();
    });

    it("running listings through the active store leaves purchases, budget and wishlist untouched", () => {
      fc.assert(
        fc.property(fc.array(opArb, { maxLength: 40 }), (ops) => {
          localStorage.clear();
          purchasesStore.set([{ id: "p1", date: "2026-11-02", amountRp: 25_000 }]);
          kitchenBudgetStore.set({ periodStart: "2026-11-01", amountRp: 1_300_000 });
          wishlistStore.set([{ id: "w1", name: "Contoh", price: 90_000, createdAt: "2026-11-01", status: "cooling" }]);
          const keys = ["cukup.purchases.v1", "cukup.kitchenBudget.v1", "cukup.wishlist.v1"];
          const before = keys.map((k) => localStorage.getItem(k));
          const savingsBefore = countedSavings(wishlistStore.get()).map((w) => w.price);

          const { listings } = run(ops);
          activeListingsStore().set(listings);

          expect(keys.map((k) => localStorage.getItem(k))).toEqual(before);
          expect(countedSavings(wishlistStore.get()).map((w) => w.price)).toEqual(savingsBefore);
          expect(purchasesStore.get()).toEqual([{ id: "p1", date: "2026-11-02", amountRp: 25_000 }]);
        }),
        { numRuns: 50 },
      );
    });

    it("the Uang and savings code does not import or name the Barangku model", () => {
      const sources = {
        "Dompet.tsx": dompetSource,
        "MetricCards.tsx": metricCardsSource,
        "metrics.ts": metricsSource,
        "moneyCard.ts": moneyCardSource,
        "kitchenBudget.ts": kitchenBudgetSource,
        "purchases.ts": purchasesSource,
        "wishlist.ts": wishlistSource,
      };
      const hits = Object.entries(sources)
        .filter(([, text]) => /barangku|listing|priceRp/i.test(text.replace(/amountRp/g, "")))
        .map(([name]) => name);
      expect(hits).toEqual([]);
    });
  });

});
