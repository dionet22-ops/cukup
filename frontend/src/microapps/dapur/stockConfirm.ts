/**
 * Pure request building for the Needs_List (superapp-v1 task 3.2, Requirements 12.1, 12.4-12.6).
 *
 * The request is built from the Saved_Schedule only; a Draft_Schedule is never an input. `owned`
 * (the commodity ids to subtract) is included only when the user confirmed the Stock_Confirmation
 * and at least one ingredient of the saved schedule is marked. Nothing here computes a quantity or
 * money: quantities shown in the dialog come from the Engine response.
 */

import type { NeedsLine } from "../../lib/schemas";
import type { ScheduleSlot } from "../../state/schedule";

export interface NeedsRequest {
  slots: ScheduleSlot[];
  /** Present only after confirmation, and then never empty. */
  owned?: string[];
}

/** Sorted, unique commodity ids marked "Sudah punya" for a recipe that is in `saved`. */
export function ownedCommodityIds(saved: readonly ScheduleSlot[], marks: readonly string[]): string[] {
  const recipes = new Set(saved.map((s) => s.recipeId));
  const ids = new Set<string>();
  for (const mark of marks) {
    const at = mark.indexOf("|");
    if (at <= 0) continue;
    if (recipes.has(mark.slice(0, at))) ids.add(mark.slice(at + 1));
  }
  return [...ids].sort();
}

/** True when the Stock_Confirmation must be shown for this schedule. */
export const needsStockConfirmation = (saved: readonly ScheduleSlot[], marks: readonly string[]): boolean =>
  ownedCommodityIds(saved, marks).length > 0;

/**
 * Body inputs of `/schedule/needs`. Without `confirmed` there is no `owned` field, whatever the
 * marks are.
 */
export function buildNeedsRequest(
  saved: readonly ScheduleSlot[],
  marks: readonly string[],
  confirmed: boolean,
): NeedsRequest {
  const slots = saved.map((s) => ({ ...s }));
  if (!confirmed) return { slots };
  const owned = ownedCommodityIds(saved, marks);
  return owned.length > 0 ? { slots, owned } : { slots };
}

/** The Engine lines the dialog lists: lines of the unconfirmed response whose commodity is marked. */
export function linesToSubtract(lines: readonly NeedsLine[], owned: readonly string[]): NeedsLine[] {
  const ids = new Set(owned);
  return lines.filter((l) => ids.has(l.commodity_id));
}
