/**
 * Pure display helpers for the plan and market screens (bento-ui Requirements 10.2, 12.1, 9.6).
 * Grouping, partitioning and sorting only; no money is computed here.
 */

import { type SwapChoices, swapActionId } from "../state/swaps";

export interface DaySlots<T> {
  day: number;
  slots: T[];
}

/**
 * Slots of week `weekIndex` (days 7*w .. 7*w+6), grouped by their `day`.
 * Original order is kept inside each group; groups are sorted by day.
 * `_slotsPerDay` is accepted for call-site symmetry with the plan settings and is not needed:
 * the engine already stamps each slot with its day.
 */
export function groupSlotsByDay<T extends { day: number }>(
  slots: readonly T[],
  _slotsPerDay: number,
  weekIndex: number,
): DaySlots<T>[] {
  const first = 7 * weekIndex;
  const last = first + 6;
  const byDay = new Map<number, T[]>();
  for (const slot of slots) {
    if (slot.day < first || slot.day > last) continue;
    const group = byDay.get(slot.day);
    if (group) group.push(slot);
    else byDay.set(slot.day, [slot]);
  }
  return [...byDay.entries()].sort(([a], [b]) => a - b).map(([day, group]) => ({ day, slots: group }));
}

export interface PartitionedMovers<T> {
  /** "Menambah biaya": impact > 0. */
  increase: T[];
  /** "Mengurangi biaya": impact < 0. */
  decrease: T[];
}

/** Splits movers by the sign of the engine's `impact`. Zero-impact movers are in neither group. */
export function partitionMovers<T extends { impact: number }>(movers: readonly T[]): PartitionedMovers<T> {
  return {
    increase: movers.filter((m) => m.impact > 0),
    decrease: movers.filter((m) => m.impact < 0),
  };
}

/** Sorted swap action ids ("swap:<recipe>:<rule>") of the accepted swaps. */
export function acceptedActionIds(choices: Pick<SwapChoices, "accepted">): string[] {
  return choices.accepted.map((a) => swapActionId(a.recipeId, a.ruleId)).sort();
}
