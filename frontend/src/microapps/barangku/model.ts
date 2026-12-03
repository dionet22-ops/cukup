/**
 * Barangku and Jual & Berbagi model (superapp-v1 tasks 7.1 to 7.3, Requirement 16).
 *
 * A device-only prototype. Nothing here is sent anywhere. A Listing price is the number the user
 * typed for a simulated offer: it is never money received and no other module reads it.
 * No function in this file does arithmetic on money.
 */

import { z } from "zod";

import { parseDigits } from "../../lib/input";
import { createStore } from "../../state/store";

export const BARANGKU_KEY = "cukup.barangku.v1";
export const LISTINGS_KEY = "cukup.listings.v1";
export const DEMO_BARANGKU_KEY = "cukup.demo.barangku.v1";
export const DEMO_LISTINGS_KEY = "cukup.demo.listings.v1";

export const NAME_MAX = 80;

export const LISTING_KINDS = ["jual", "gratis"] as const;
export const LISTING_STATUSES = ["terbit", "dipesan", "diserahkan"] as const;
export const CONDITIONS = ["baru", "baik", "cukup"] as const;

export type ListingKind = (typeof LISTING_KINDS)[number];
export type ListingStatus = (typeof LISTING_STATUSES)[number];
export type Condition = (typeof CONDITIONS)[number];

export const barangkuItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(NAME_MAX),
  createdAt: z.string().min(1),
  /** True only for the fictional items seeded into the Demo_Slot. The UI labels them "Contoh". */
  sample: z.boolean().optional(),
});
export type BarangkuItem = z.infer<typeof barangkuItemSchema>;

/**
 * Fictional items shown in the Demo_Slot so the demo does not start empty. They are written to the
 * demo keys only (see `enterDemo`) and never to the personal store.
 */
export const DEMO_SAMPLE_ITEMS: readonly BarangkuItem[] = [
  { id: "contoh-kereta-bayi", name: "Kereta bayi", createdAt: "2026-11-01T00:00:00.000Z", sample: true },
  { id: "contoh-sepeda-anak", name: "Sepeda anak", createdAt: "2026-11-01T00:00:01.000Z", sample: true },
  { id: "contoh-penanak-nasi", name: "Penanak nasi", createdAt: "2026-11-01T00:00:02.000Z", sample: true },
];

export const listingSchema = z
  .object({
    id: z.string().min(1),
    itemId: z.string().min(1),
    kind: z.enum(LISTING_KINDS),
    /** Integer rupiah as typed by the user (Jual), null for Gratis. Never money received. */
    priceRp: z.number().int().nonnegative().refine(Number.isSafeInteger).nullable(),
    condition: z.enum(CONDITIONS),
    /** Key into the `cukup-photos` IndexedDB store, or null. */
    photoId: z.string().min(1).nullable(),
    status: z.enum(LISTING_STATUSES),
  })
  .refine((l) => (l.kind === "gratis" ? l.priceRp === null : l.priceRp !== null), "price does not match kind");
export type Listing = z.infer<typeof listingSchema>;

const parseItems = (raw: unknown): BarangkuItem[] | null => {
  const parsed = z.array(barangkuItemSchema).safeParse(raw);
  return parsed.success ? parsed.data : null;
};
const parseListings = (raw: unknown): Listing[] | null => {
  const parsed = z.array(listingSchema).safeParse(raw);
  return parsed.success ? parsed.data : null;
};

export const barangkuStore = createStore<BarangkuItem[]>({ key: BARANGKU_KEY, initial: [], validate: parseItems });
export const listingsStore = createStore<Listing[]>({ key: LISTINGS_KEY, initial: [], validate: parseListings });
export const demoBarangkuStore = createStore<BarangkuItem[]>({
  key: DEMO_BARANGKU_KEY,
  initial: [],
  validate: parseItems,
});
export const demoListingsStore = createStore<Listing[]>({
  key: DEMO_LISTINGS_KEY,
  initial: [],
  validate: parseListings,
});

// ---------------------------------------------------------------------------------------------
// Items

export type ItemError = "invalid_name" | "invalid_id" | "duplicate_id";
export type ItemResult = { ok: true; items: BarangkuItem[] } | { ok: false; error: ItemError };

/** Pure: add an item by name. The name is trimmed. The input list is not changed. */
export function addItem(list: readonly BarangkuItem[], item: BarangkuItem): ItemResult {
  if (typeof item.id !== "string" || item.id === "") return { ok: false, error: "invalid_id" };
  if (list.some((i) => i.id === item.id)) return { ok: false, error: "duplicate_id" };
  const name = typeof item.name === "string" ? item.name.trim() : "";
  if (name === "" || name.length > NAME_MAX) return { ok: false, error: "invalid_name" };
  return { ok: true, items: [...list, { ...item, name }] };
}

// ---------------------------------------------------------------------------------------------
// Listings

/** A listing that still holds its item: published or reserved, not yet handed over. */
export const isActive = (l: Pick<Listing, "status">): boolean => l.status === "terbit" || l.status === "dipesan";

export const activeListingFor = (listings: readonly Listing[], itemId: string): Listing | undefined =>
  listings.find((l) => l.itemId === itemId && isActive(l));

/** The only allowed transitions: terbit -> dipesan -> diserahkan. */
const NEXT: Readonly<Record<ListingStatus, ListingStatus | null>> = {
  terbit: "dipesan",
  dipesan: "diserahkan",
  diserahkan: null,
};

export const nextStatus = (status: ListingStatus): ListingStatus | null => NEXT[status];

export type PriceResult = { ok: true; priceRp: number | null } | { ok: false; error: "price_required" | "price_invalid" };

/** Jual needs a non-negative integer rupiah typed as digits. Gratis has no price. */
export function parseListingPrice(kind: ListingKind, text: string): PriceResult {
  if (kind === "gratis") return { ok: true, priceRp: null };
  const trimmed = text.trim();
  if (trimmed === "") return { ok: false, error: "price_required" };
  const value = parseDigits(trimmed);
  return value === null ? { ok: false, error: "price_invalid" } : { ok: true, priceRp: value };
}

export interface ListingDraft {
  itemId: string;
  kind: ListingKind;
  /** Raw text of the price field. Ignored for Gratis. */
  priceText: string;
  condition: Condition;
  photoId: string | null;
}

export type PublishError = "item_missing" | "price_required" | "price_invalid" | "already_active" | "invalid_id";
export type PublishResult = { ok: true; listings: Listing[]; listing: Listing } | { ok: false; error: PublishError };

/** Pure: publish a draft as a Listing with status `terbit`. One active listing per item. */
export function publishListing(
  listings: readonly Listing[],
  items: readonly BarangkuItem[],
  draft: ListingDraft,
  id: string,
): PublishResult {
  if (id === "" || listings.some((l) => l.id === id)) return { ok: false, error: "invalid_id" };
  if (!items.some((i) => i.id === draft.itemId)) return { ok: false, error: "item_missing" };
  if (activeListingFor(listings, draft.itemId)) return { ok: false, error: "already_active" };
  const price = parseListingPrice(draft.kind, draft.priceText);
  if (!price.ok) return price;
  const listing: Listing = {
    id,
    itemId: draft.itemId,
    kind: draft.kind,
    priceRp: price.priceRp,
    condition: draft.condition,
    photoId: draft.photoId,
    status: "terbit",
  };
  return { ok: true, listings: [...listings, listing], listing };
}

export type TransitionError = "not_found" | "not_allowed";
export type TransitionResult = { ok: true; listings: Listing[] } | { ok: false; error: TransitionError };

/**
 * Pure: the user moves one listing to `to`. Only the next status is allowed (a manual step), so a
 * second reservation or a jump from `terbit` to `diserahkan` is rejected and nothing changes.
 */
export function transition(listings: readonly Listing[], id: string, to: ListingStatus): TransitionResult {
  const current = listings.find((l) => l.id === id);
  if (!current) return { ok: false, error: "not_found" };
  if (NEXT[current.status] !== to) return { ok: false, error: "not_allowed" };
  return { ok: true, listings: listings.map((l) => (l.id === id ? { ...l, status: to } : l)) };
}

/**
 * The fields a Listing shows, in display order. The preview and the published card both render
 * from this one list, so the preview shows exactly what the Listing shows (Requirement 16.4).
 */
export type ListingField =
  | { field: "item"; value: string }
  | { field: "kind"; value: ListingKind }
  | { field: "price"; value: number }
  | { field: "condition"; value: Condition }
  | { field: "photo"; value: string | null }
  | { field: "status"; value: ListingStatus };

export function listingFields(
  itemName: string,
  listing: Pick<Listing, "kind" | "priceRp" | "condition" | "photoId" | "status">,
): ListingField[] {
  return [
    { field: "item", value: itemName },
    { field: "kind", value: listing.kind },
    ...(listing.kind === "jual" && listing.priceRp !== null ? [{ field: "price" as const, value: listing.priceRp }] : []),
    { field: "condition", value: listing.condition },
    { field: "photo", value: listing.photoId },
    { field: "status", value: listing.status },
  ];
}
