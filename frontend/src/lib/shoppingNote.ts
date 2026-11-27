/**
 * polish-v2 task 4.8 (Requirements 1.10, 1.11): explains a gap between the shopping total and the
 * sum of the dish costs for the same week. Pure integer comparison of engine values.
 *
 * Each shopping line is rounded once, so rounding alone can move the total by at most one rupiah
 * per line. A larger gap also comes from scope: the shopping list prices the whole week's
 * ingredients, while dish costs price each cooked dish.
 */

import { type Rupiah, rawInt, rupiahFromApi } from "./money";

export type ShoppingNote = { reason: "rounding" | "scope_and_rounding"; difference: Rupiah };

export function shoppingNote(
  shoppingTotal: Rupiah,
  dishCosts: readonly Rupiah[],
  lineCount: number,
): ShoppingNote | null {
  const dishSum = dishCosts.reduce((sum, c) => sum + rawInt(c), 0);
  const diff = rawInt(shoppingTotal) - dishSum;
  if (diff === 0) return null;
  return {
    reason: Math.abs(diff) <= lineCount ? "rounding" : "scope_and_rounding",
    difference: rupiahFromApi(Math.abs(diff)),
  };
}
