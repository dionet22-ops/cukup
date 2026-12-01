/**
 * Recorded purchases, the source of Actual_Spend (superapp-v1 Requirements 6.4, 6.10):
 * `[{ id, date, amountRp }]`, integer rupiah, stored on the device. Checking an item on the
 * Needs_List is not a purchase. The frontend does not add the amounts up; the total that goes to
 * `POST /budget/remaining` is decided by the caller.
 */

import { z } from "zod";

import { isIsoDate } from "../lib/week";
import { createStore } from "./store";

export const purchaseSchema = z.object({
  id: z.string().min(1),
  date: z.string().refine(isIsoDate, "not an ISO date"),
  amountRp: z.number().int().nonnegative().refine(Number.isSafeInteger),
});
export type Purchase = z.infer<typeof purchaseSchema>;

export const PURCHASES_KEY = "cukup.purchases.v1";
export const DEMO_PURCHASES_KEY = "cukup.demo.purchases.v1";

const validate = (raw: unknown): Purchase[] | null => {
  const parsed = z.array(purchaseSchema).safeParse(raw);
  return parsed.success ? parsed.data : null;
};

export const purchasesStore = createStore<Purchase[]>({ key: PURCHASES_KEY, initial: [], validate });
export const demoPurchasesStore = createStore<Purchase[]>({ key: DEMO_PURCHASES_KEY, initial: [], validate });

export type PurchaseError = "invalid_date" | "invalid_amount" | "invalid_id" | "duplicate_id";

export type PurchaseResult = { ok: true; purchases: Purchase[] } | { ok: false; error: PurchaseError };

/** Pure: add a purchase after validating it. The input list is not changed. */
export function addPurchase(list: readonly Purchase[], purchase: Purchase): PurchaseResult {
  if (typeof purchase.id !== "string" || purchase.id === "") return { ok: false, error: "invalid_id" };
  if (list.some((p) => p.id === purchase.id)) return { ok: false, error: "duplicate_id" };
  if (!isIsoDate(purchase.date)) return { ok: false, error: "invalid_date" };
  if (!Number.isSafeInteger(purchase.amountRp) || purchase.amountRp < 0) return { ok: false, error: "invalid_amount" };
  return { ok: true, purchases: [...list, { ...purchase }] };
}

/** Pure: remove a purchase by id. */
export const removePurchase = (list: readonly Purchase[], id: string): Purchase[] => list.filter((p) => p.id !== id);
