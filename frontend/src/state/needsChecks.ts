/**
 * Needs_List state kept on the device (superapp-v1 task 4.1, Requirements 13.3, 13.4, 13.7).
 *
 * - Checks: one boolean per `weekStart:commodityId`. A check is a manual tick, not a purchase: no
 *   code here or in Daftar writes purchases or Actual_Spend.
 * - Confirmation: after the user confirmed a stock subtraction for one Saved_Schedule (`savedAt`),
 *   the owned commodity ids that were sent are kept, so a reload asks the Engine for the same
 *   subtracted list. Marks alone never subtract; a later saved schedule has another `savedAt` and
 *   so the confirmation no longer applies.
 *
 * Personal and demo use separate keys.
 */

import { z } from "zod";

import { createStore } from "./store";

export const NEEDS_CHECKS_KEY = "cukup.needsChecks.v1";
export const DEMO_NEEDS_CHECKS_KEY = "cukup.demo.needsChecks.v1";
export const NEEDS_CONFIRM_KEY = "cukup.needsConfirm.v1";
export const DEMO_NEEDS_CONFIRM_KEY = "cukup.demo.needsConfirm.v1";

export type NeedsChecks = Record<string, boolean>;

const checksValidate = (raw: unknown): NeedsChecks | null => {
  const parsed = z.record(z.string(), z.boolean()).safeParse(raw);
  return parsed.success ? parsed.data : null;
};

export const needsChecksStore = createStore<NeedsChecks>({ key: NEEDS_CHECKS_KEY, initial: {}, validate: checksValidate });
export const demoNeedsChecksStore = createStore<NeedsChecks>({
  key: DEMO_NEEDS_CHECKS_KEY,
  initial: {},
  validate: checksValidate,
});

export const checkKey = (weekStart: string, commodityId: string): string => `${weekStart}:${commodityId}`;

/** Pure: set or clear one check (cleared checks are removed). The input is not changed. */
export function setChecked(checks: NeedsChecks, weekStart: string, commodityId: string, checked: boolean): NeedsChecks {
  const key = checkKey(weekStart, commodityId);
  const rest = Object.fromEntries(Object.entries(checks).filter(([k]) => k !== key));
  return checked ? { ...rest, [key]: true } : rest;
}

/** The confirmed stock subtraction of one Saved_Schedule. */
export interface NeedsConfirm {
  savedAt: string;
  confirmed: true;
  owned: string[];
}

const confirmValidate = (raw: unknown): NeedsConfirm | null => {
  if (raw === null) return null;
  const parsed = z
    .object({ savedAt: z.string(), confirmed: z.literal(true), owned: z.array(z.string()).min(1) })
    .safeParse(raw);
  return parsed.success ? parsed.data : null;
};

export const needsConfirmStore = createStore<NeedsConfirm | null>({
  key: NEEDS_CONFIRM_KEY,
  initial: null,
  validate: confirmValidate,
});
export const demoNeedsConfirmStore = createStore<NeedsConfirm | null>({
  key: DEMO_NEEDS_CONFIRM_KEY,
  initial: null,
  validate: confirmValidate,
});

/** The confirmation that applies to this Saved_Schedule, or null (no confirmation or another save). */
export function confirmFor(confirm: NeedsConfirm | null, savedAt: string | null): NeedsConfirm | null {
  return confirm !== null && savedAt !== null && confirm.savedAt === savedAt ? confirm : null;
}
