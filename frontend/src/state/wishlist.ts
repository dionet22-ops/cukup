/** Tunda Dulu wishlist, stored on the device only (dapur-app Requirement 10.4, superapp-v1 Requirement 14). */

import { z } from "zod";

import { daysLeft } from "../lib/coolingOff";
import { parseProductLink } from "../lib/productLink";
import { createStore } from "./store";

export const WISH_STATUSES = ["saved", "cooling", "evaluate", "planned", "postponed", "dropped"] as const;
export type WishStatus = (typeof WISH_STATUSES)[number];

export const itemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  price: z.number().int().nonnegative().refine(Number.isSafeInteger),
  /** Date the wish was first saved. Never changes (also not on "Tunda lagi"). */
  createdAt: z.string(),
  /** Start of the current 7-day cooling-off window. Missing on older items; `coolingStart` falls back to `createdAt`. */
  coolingStartedAt: z.string().optional(),
  /** Optional shop page (http or https). Never fetched, never a sign that the price is verified. */
  productLink: z.string().optional(),
  /** Missing on items stored before superapp-v1; derived on read by `normalizeItem`. */
  status: z.enum(WISH_STATUSES).optional(),
});
export type WishItem = z.infer<typeof itemSchema>;

/** Start of the current cooling-off window: `coolingStartedAt`, else the original save date. */
export function coolingStart(item: Pick<WishItem, "createdAt" | "coolingStartedAt">): string {
  return item.coolingStartedAt ?? item.createdAt;
}

/** Default status of an item that has none: still inside the 7 days = cooling, otherwise evaluate. */
export function defaultStatus(windowStart: string, now: number = Date.now()): WishStatus {
  return daysLeft(windowStart, now) > 0 ? "cooling" : "evaluate";
}

/**
 * Fill the status and drop an unusable link from the in-memory value. Stored data is not rewritten
 * or deleted here; the stored value changes only when the user next saves the list.
 */
export function normalizeItem(item: WishItem, now: number = Date.now()): WishItem {
  const { productLink, ...rest } = item;
  const link = productLink === undefined ? null : parseProductLink(productLink);
  return {
    ...rest,
    ...(link && link.ok && link.url ? { productLink: link.url } : {}),
    // In-memory migration: older items had no separate window start.
    coolingStartedAt: coolingStart(item),
    status: item.status ?? defaultStatus(coolingStart(item), now),
  };
}

/**
 * The items that count toward any savings figure. A wish marked "Tidak jadi" (`dropped`) is not
 * money kept, so it is left out. Selection only: no rupiah arithmetic happens here.
 */
export function countedSavings(items: readonly WishItem[]): WishItem[] {
  return items.filter((item) => item.status !== "dropped");
}

/**
 * The status to show and act on now. A stored `saved` or `cooling` item whose 7 days are over,
 * or a `postponed` item whose renewed 7 days are over, is ready for the evaluation step.
 */
export function effectiveStatus(item: WishItem, now: number = Date.now()): WishStatus {
  const start = coolingStart(item);
  const status = item.status ?? defaultStatus(start, now);
  if ((status === "saved" || status === "cooling" || status === "postponed") && daysLeft(start, now) === 0) {
    return "evaluate";
  }
  return status;
}

function withItem(items: readonly WishItem[], id: string, change: (item: WishItem) => WishItem): WishItem[] {
  return items.map((item) => (item.id === id ? change(item) : item));
}

/** "Tetap rencanakan": the wish stays and is planned. */
export function markPlanned(items: readonly WishItem[], id: string): WishItem[] {
  return withItem(items, id, (item) => ({ ...item, status: "planned" }));
}

/** "Tunda lagi": a new 7-day cooling-off starts from `now`. `createdAt` (the original save date) is kept. */
export function postpone(items: readonly WishItem[], id: string, now: number = Date.now()): WishItem[] {
  return withItem(items, id, (item) => ({
    ...item,
    status: "postponed",
    coolingStartedAt: new Date(now).toISOString(),
  }));
}

/** "Tidak jadi": the item stays in the list with status `dropped`; nothing is deleted. */
export function drop(items: readonly WishItem[], id: string): WishItem[] {
  return withItem(items, id, (item) => ({ ...item, status: "dropped" }));
}

/** Validate a stored list and normalize it. Returns null when the shape is wrong. */
export function parseWishlist(raw: unknown): WishItem[] | null {
  const parsed = z.array(itemSchema).safeParse(raw);
  return parsed.success ? parsed.data.map((item) => normalizeItem(item)) : null;
}

export const wishlistStore = createStore<WishItem[]>({
  key: "cukup.wishlist.v1",
  initial: [],
  validate: parseWishlist,
});

export const useWishlist = () => wishlistStore.use();
