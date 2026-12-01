/** superapp-v1 task 5.1, Requirement 14: old stored wishlist items still load, nothing is deleted. */

import { beforeEach, describe, expect, it } from "vitest";

import { demoWishlistStore } from "./demoSlot";
import { type WishItem, countedSavings, drop, effectiveStatus, markPlanned, parseWishlist, postpone, wishlistStore } from "./wishlist";

const KEY = "cukup.wishlist.v1";
const NOW = Date.UTC(2026, 10, 26, 10);

describe("wishlist normalization", () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
  });

  it("loads an old stored item without link or status and derives the status", () => {
    const fresh = new Date(Date.now() - 86_400_000).toISOString();
    const old = new Date(Date.now() - 20 * 86_400_000).toISOString();
    const stored = [
      { id: "a", name: "Kereta bayi", price: 3500000, createdAt: fresh },
      { id: "b", name: "Sepatu", price: 500000, createdAt: old },
    ];
    globalThis.localStorage.setItem(KEY, JSON.stringify(stored));
    wishlistStore.reload();
    const items = wishlistStore.get();
    expect(items.map((i) => [i.id, i.name, i.price, i.status])).toEqual([
      ["a", "Kereta bayi", 3500000, "cooling"],
      ["b", "Sepatu", 500000, "evaluate"],
    ]);
    expect(items[0]?.productLink).toBeUndefined();
    // Nothing was deleted from storage by reading.
    expect(JSON.parse(globalThis.localStorage.getItem(KEY) as string)).toEqual(stored);
  });

  it("keeps a valid stored link and status", () => {
    const list = parseWishlist([
      { id: "a", name: "X", price: 1, createdAt: new Date(NOW).toISOString(), productLink: "https://shop.example/x", status: "planned" },
    ]);
    expect(list?.[0]).toMatchObject({ productLink: "https://shop.example/x", status: "planned" });
  });

  it("drops an unsafe stored link in memory only", () => {
    const list = parseWishlist([{ id: "a", name: "X", price: 1, createdAt: "2026-01-01T00:00:00.000Z", productLink: "javascript:alert(1)" }]);
    expect(list?.[0]?.productLink).toBeUndefined();
    expect(list?.[0]?.name).toBe("X");
  });

  it("rejects a list with a wrong shape", () => {
    expect(parseWishlist([{ id: "a", name: "", price: 1, createdAt: "x" }])).toBeNull();
    expect(parseWishlist([{ id: "a", name: "X", price: 1, createdAt: "x", status: "bogus" }])).toBeNull();
  });

  it("the demo slot normalizes too and uses its own key", () => {
    globalThis.localStorage.setItem("cukup.demo.wishlist.v1", JSON.stringify([{ id: "d", name: "Demo", price: 10, createdAt: "2020-01-01T00:00:00.000Z" }]));
    demoWishlistStore.reload();
    expect(demoWishlistStore.get()[0]?.status).toBe("evaluate");
    expect(globalThis.localStorage.getItem(KEY)).toBeNull();
  });
});

describe("wishlist status reducers (superapp-v1 task 5.3, Requirements 14.7, 14.8)", () => {
  const DAY = 86_400_000;
  const mk = (id: string, status: WishItem["status"], createdAt: string): WishItem => ({ id, name: id, price: 1000, createdAt, status });
  const created = new Date(NOW - 8 * DAY).toISOString();

  it("effectiveStatus moves a finished cooling or postponed wish to evaluate", () => {
    expect(effectiveStatus(mk("a", "cooling", created), NOW)).toBe("evaluate");
    expect(effectiveStatus(mk("a", "postponed", created), NOW)).toBe("evaluate");
    expect(effectiveStatus(mk("a", "cooling", new Date(NOW - DAY).toISOString()), NOW)).toBe("cooling");
    expect(effectiveStatus(mk("a", "planned", created), NOW)).toBe("planned");
    expect(effectiveStatus(mk("a", "dropped", created), NOW)).toBe("dropped");
  });

  it("markPlanned, postpone and drop change only the target and delete nothing", () => {
    const list = [mk("a", "cooling", created), mk("b", "cooling", created)];
    const snapshot = JSON.stringify(list);
    expect(markPlanned(list, "a").map((i) => i.status)).toEqual(["planned", "cooling"]);
    expect(drop(list, "b").map((i) => i.status)).toEqual(["cooling", "dropped"]);
    expect(drop(list, "b")).toHaveLength(2);
    const later = postpone(list, "a", NOW);
    // Batch 1 item 5: the original save date stays, the new window starts now.
    expect(later[0]).toMatchObject({ status: "postponed", createdAt: created, coolingStartedAt: new Date(NOW).toISOString() });
    expect(effectiveStatus(later[0] as WishItem, NOW)).toBe("postponed");
    expect(later[1]).toEqual(list[1]);
    expect(JSON.stringify(list)).toBe(snapshot);
  });

  it("an item stored without coolingStartedAt is migrated in memory from createdAt", () => {
    const [item] = parseWishlist([{ id: "a", name: "X", price: 1, createdAt: created }]) ?? [];
    expect(item?.createdAt).toBe(created);
    expect(item?.coolingStartedAt).toBe(created);
  });

  it("an unknown id changes nothing", () => {
    const list = [mk("a", "cooling", created)];
    expect(drop(list, "zzz")).toEqual(list);
  });

  it("a dropped wish is excluded from savings", () => {
    const list = drop([mk("a", "evaluate", created), mk("b", "evaluate", created)], "a");
    expect(countedSavings(list).map((i) => i.id)).toEqual(["b"]);
  });
});
