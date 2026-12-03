/** superapp-v1 tasks 7.1 and 7.2: Barangku and Listing model (Requirement 16). */

import { describe, expect, it } from "vitest";

import {
  type BarangkuItem,
  type Listing,
  type ListingDraft,
  NAME_MAX,
  activeListingFor,
  addItem,
  barangkuStore,
  listingFields,
  listingsStore,
  nextStatus,
  parseListingPrice,
  publishListing,
  transition,
} from "./model";

const item = (id: string, name = "Stroller bayi"): BarangkuItem => ({ id, name, createdAt: "2026-11-01T00:00:00.000Z" });
const draft = (patch: Partial<ListingDraft> = {}): ListingDraft => ({
  itemId: "i1",
  kind: "jual",
  priceText: "150000",
  condition: "baik",
  photoId: null,
  ...patch,
});

describe("addItem", () => {
  it("adds a trimmed name without changing the input list", () => {
    const list: BarangkuItem[] = [];
    const r = addItem(list, item("a", "  Kursi makan  "));
    expect(r.ok && r.items[0]?.name).toBe("Kursi makan");
    expect(list).toEqual([]);
  });

  it.each([["", "invalid_name"], ["   ", "invalid_name"], ["x".repeat(NAME_MAX + 1), "invalid_name"]])(
    "rejects name %j",
    (name, error) => {
      expect(addItem([], item("a", name))).toEqual({ ok: false, error });
    },
  );

  it("rejects an empty or duplicate id", () => {
    expect(addItem([], item("", "ok"))).toEqual({ ok: false, error: "invalid_id" });
    expect(addItem([item("a")], item("a", "lain"))).toEqual({ ok: false, error: "duplicate_id" });
  });
});

describe("parseListingPrice", () => {
  it("Jual needs a non-negative integer typed as digits", () => {
    expect(parseListingPrice("jual", "150000")).toEqual({ ok: true, priceRp: 150000 });
    expect(parseListingPrice("jual", "0")).toEqual({ ok: true, priceRp: 0 });
    expect(parseListingPrice("jual", "")).toEqual({ ok: false, error: "price_required" });
    for (const bad of ["-1", "1.5", "1,5", "1e3", "Rp 100", "abc", "150.000"]) {
      expect(parseListingPrice("jual", bad), bad).toEqual({ ok: false, error: "price_invalid" });
    }
  });

  it("Gratis has no price, whatever was typed", () => {
    expect(parseListingPrice("gratis", "999")).toEqual({ ok: true, priceRp: null });
  });
});

describe("publishListing", () => {
  const items = [item("i1"), item("i2", "Sepeda")];

  it("publishes Jual with an integer price and status terbit", () => {
    const r = publishListing([], items, draft(), "l1");
    expect(r.ok && r.listing).toEqual({
      id: "l1",
      itemId: "i1",
      kind: "jual",
      priceRp: 150000,
      condition: "baik",
      photoId: null,
      status: "terbit",
    });
  });

  it("publishes Gratis with a null price", () => {
    const r = publishListing([], items, draft({ kind: "gratis", priceText: "123" }), "l1");
    expect(r.ok && r.listing.priceRp).toBeNull();
  });

  it("rejects a missing price, a bad price and an unknown item without changing the list", () => {
    expect(publishListing([], items, draft({ priceText: "" }), "l1")).toEqual({ ok: false, error: "price_required" });
    expect(publishListing([], items, draft({ priceText: "1.5" }), "l1")).toEqual({ ok: false, error: "price_invalid" });
    expect(publishListing([], items, draft({ itemId: "zzz" }), "l1")).toEqual({ ok: false, error: "item_missing" });
    expect(publishListing([], items, draft(), "")).toEqual({ ok: false, error: "invalid_id" });
  });

  it("allows one active listing per item and frees the item after handover", () => {
    const first = publishListing([], items, draft(), "l1");
    if (!first.ok) throw new Error("setup");
    expect(publishListing(first.listings, items, draft(), "l2")).toEqual({ ok: false, error: "already_active" });
    expect(publishListing(first.listings, items, draft({ itemId: "i2" }), "l2").ok).toBe(true);
    const reserved = transition(first.listings, "l1", "dipesan");
    if (!reserved.ok) throw new Error("setup");
    expect(publishListing(reserved.listings, items, draft(), "l2")).toEqual({ ok: false, error: "already_active" });
    const done = transition(reserved.listings, "l1", "diserahkan");
    if (!done.ok) throw new Error("setup");
    expect(activeListingFor(done.listings, "i1")).toBeUndefined();
    expect(publishListing(done.listings, items, draft(), "l2").ok).toBe(true);
  });
});

describe("transition", () => {
  const base: Listing = {
    id: "l1",
    itemId: "i1",
    kind: "gratis",
    priceRp: null,
    condition: "baik",
    photoId: null,
    status: "terbit",
  };

  it("moves only terbit -> dipesan -> diserahkan", () => {
    expect(nextStatus("terbit")).toBe("dipesan");
    expect(nextStatus("dipesan")).toBe("diserahkan");
    expect(nextStatus("diserahkan")).toBeNull();
    expect(transition([base], "l1", "diserahkan")).toEqual({ ok: false, error: "not_allowed" });
    expect(transition([base], "l1", "terbit")).toEqual({ ok: false, error: "not_allowed" });
    expect(transition([{ ...base, status: "diserahkan" }], "l1", "dipesan")).toEqual({ ok: false, error: "not_allowed" });
    expect(transition([base], "nope", "dipesan")).toEqual({ ok: false, error: "not_found" });
  });
});

describe("listingFields", () => {
  it("lists a price only for Jual", () => {
    const jual = listingFields("Kursi", { kind: "jual", priceRp: 5000, condition: "baik", photoId: null, status: "terbit" });
    const gratis = listingFields("Kursi", { kind: "gratis", priceRp: null, condition: "baik", photoId: null, status: "terbit" });
    expect(jual.map((f) => f.field)).toEqual(["item", "kind", "price", "condition", "photo", "status"]);
    expect(gratis.map((f) => f.field)).toEqual(["item", "kind", "condition", "photo", "status"]);
  });

  it("has no field for a name, address or location", () => {
    const fields = listingFields("Kursi", { kind: "jual", priceRp: 1, condition: "baik", photoId: null, status: "terbit" });
    expect(fields.map((f) => f.field).join(",")).not.toMatch(/address|alamat|location|lokasi|child|anak/);
  });
});

describe("stores", () => {
  it("persist and reload, and drop invalid stored data", () => {
    barangkuStore.set([item("a")]);
    barangkuStore.reload();
    expect(barangkuStore.get()).toHaveLength(1);
    localStorage.setItem("cukup.barangku.v1", JSON.stringify([{ id: "a", name: "", createdAt: "x" }]));
    barangkuStore.reload();
    expect(barangkuStore.get()).toEqual([]);

    // A Gratis listing carrying a price, and a Jual listing without one, are both invalid.
    const bad = { id: "l", itemId: "a", condition: "baik", photoId: null, status: "terbit" };
    localStorage.setItem("cukup.listings.v1", JSON.stringify([{ ...bad, kind: "gratis", priceRp: 5 }]));
    listingsStore.reload();
    expect(listingsStore.get()).toEqual([]);
    localStorage.setItem("cukup.listings.v1", JSON.stringify([{ ...bad, kind: "jual", priceRp: null }]));
    listingsStore.reload();
    expect(listingsStore.get()).toEqual([]);
    localStorage.setItem("cukup.listings.v1", JSON.stringify([{ ...bad, kind: "jual", priceRp: 1.5 }]));
    listingsStore.reload();
    expect(listingsStore.get()).toEqual([]);
  });
});
