/**
 * "Sudah punya" marks (superapp-v1 task 3.2, Requirements 11.4, 12.4, 12.5).
 *
 * One mark per `recipeId + commodityId`, kept on the device only. Personal and demo marks use
 * separate keys. A mark is not a stock quantity and never changes a list by itself: the Needs_List
 * only changes after the user confirms (see `microapps/dapur/stockConfirm.ts`).
 */

import { z } from "zod";

import { createStore } from "./store";

export const OWNED_KEY = "cukup.owned.v1";
export const DEMO_OWNED_KEY = "cukup.demo.owned.v1";

/** Marks are stored as a sorted list of `recipeId|commodityId` keys. */
export type OwnedMarks = string[];

export const ownedKey = (recipeId: string, commodityId: string): string => `${recipeId}|${commodityId}`;

const validate = (raw: unknown): OwnedMarks | null => {
  const parsed = z.array(z.string().regex(/^[^|]+\|[^|]+$/)).safeParse(raw);
  return parsed.success ? parsed.data : null;
};

export const ownedStore = createStore<OwnedMarks>({ key: OWNED_KEY, initial: [], validate });
export const demoOwnedStore = createStore<OwnedMarks>({ key: DEMO_OWNED_KEY, initial: [], validate });

export const isOwned = (marks: readonly string[], recipeId: string, commodityId: string): boolean =>
  marks.includes(ownedKey(recipeId, commodityId));

/** Pure: set or clear one mark. The input list is not changed. */
export function setOwned(marks: readonly string[], recipeId: string, commodityId: string, owned: boolean): OwnedMarks {
  const key = ownedKey(recipeId, commodityId);
  const rest = marks.filter((m) => m !== key);
  return owned ? [...rest, key].sort() : rest;
}
