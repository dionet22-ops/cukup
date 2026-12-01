/**
 * Kitchen_Budget (superapp-v1 Requirements 6.4, 6.10): `{ periodStart, amountRp }`, integer rupiah,
 * stored on the device. The amount is user input, not an Engine result; the frontend only stores
 * and sends it. The remaining amount comes from `POST /budget/remaining`.
 */

import { z } from "zod";

import { isIsoDate } from "../lib/week";
import { createStore } from "./store";

export const budgetSchema = z.object({
  periodStart: z.string().refine(isIsoDate, "not an ISO date"),
  amountRp: z.number().int().nonnegative().refine(Number.isSafeInteger),
});
export type KitchenBudget = z.infer<typeof budgetSchema>;

export const KITCHEN_BUDGET_KEY = "cukup.kitchenBudget.v1";
export const DEMO_KITCHEN_BUDGET_KEY = "cukup.demo.kitchenBudget.v1";

const validate = (raw: unknown): KitchenBudget | null => {
  const parsed = budgetSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
};

export const kitchenBudgetStore = createStore<KitchenBudget | null>({
  key: KITCHEN_BUDGET_KEY,
  initial: null,
  validate,
});
export const demoKitchenBudgetStore = createStore<KitchenBudget | null>({
  key: DEMO_KITCHEN_BUDGET_KEY,
  initial: null,
  validate,
});

export type BudgetError = "invalid_date" | "invalid_amount";

export type BudgetResult = { ok: true; budget: KitchenBudget } | { ok: false; error: BudgetError };

/** Validate form input: a real date and a non-negative whole number of rupiah. */
export function parseBudget(periodStart: string, amountRp: number): BudgetResult {
  if (!isIsoDate(periodStart)) return { ok: false, error: "invalid_date" };
  if (typeof amountRp !== "number" || !Number.isSafeInteger(amountRp) || amountRp < 0) {
    return { ok: false, error: "invalid_amount" };
  }
  return { ok: true, budget: { periodStart, amountRp } };
}
