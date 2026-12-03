/**
 * Household profile, stored on the device only (dapur-app Requirement 3.7).
 * Values are what the user typed (or the fictional demo household); they are sent to the API as
 * inputs and never combined by the app.
 */

import { z } from "zod";

import type { DemoHousehold } from "../lib/schemas";
import { createStore } from "./store";

const int = z.number().int().nonnegative().refine(Number.isSafeInteger);
const range = z.object({ low: int, high: int });

export const profileSchema = z.object({
  version: z.literal(1),
  province: z.string().regex(/^[a-z0-9_-]{1,40}$/),
  adults: int,
  children: int,
  childFactorPermille: int,
  foodBudget: int,
  laukSayurEnvelope: int,
  favoriteRecipeIds: z.array(z.string()).min(1),
  income: range.nullable(),
  installments: range.nullable(),
  workHoursPerMonth: int,
  periodPrev: z.string().regex(/^\d{4}-\d{2}$/),
  periodNow: z.string().regex(/^\d{4}-\d{2}$/),
  plan: z.object({
    days: int,
    slotsPerDay: int,
    maxPerWeek: int,
    staples: z.array(z.object({ commodityId: z.string(), qtyBasePerPortionPerDay: int })),
  }),
  overrides: z.record(z.string(), int),
});

export type Profile = z.infer<typeof profileSchema>;
export type PlanSettings = Profile["plan"];

/** Default working hours per month (Kepmenaker KEP.102/MEN/VI/2004; see docs/DATA_SOURCES.md). */
export const DEFAULT_WORK_HOURS = 173;
export const DEFAULT_CHILD_FACTOR = 500;

/** "nasional:2026-10:0e2e236f" -> "2026-10". */
export function periodOfSnapshot(snapshotId: string): string {
  const period = snapshotId.split(":")[1];
  if (!period || !/^\d{4}-\d{2}$/.test(period)) throw new Error(`bad snapshot id ${snapshotId}`);
  return period;
}

export function planSettingsFromDemo(demo: DemoHousehold): PlanSettings {
  return {
    days: demo.plan.days,
    slotsPerDay: demo.plan.slots_per_day,
    maxPerWeek: demo.plan.max_per_week,
    staples: demo.plan.staples.map((s) => ({
      commodityId: s.commodity_id,
      qtyBasePerPortionPerDay: s.qty_base_per_portion_per_day,
    })),
  };
}

/** The fictional demo household (Sari persona) as a profile. */
export function profileFromDemo(demo: DemoHousehold): Profile {
  return {
    version: 1,
    province: demo.province,
    adults: demo.adults,
    children: demo.children,
    childFactorPermille: demo.child_factor_permille,
    foodBudget: demo.food_budget,
    laukSayurEnvelope: demo.lauk_sayur_envelope,
    favoriteRecipeIds: [...demo.favorite_recipe_ids],
    income: { ...demo.income },
    installments: { ...demo.fixed_installments },
    workHoursPerMonth: demo.work_hours_per_month,
    periodPrev: periodOfSnapshot(demo.demo_snapshot_prev),
    periodNow: periodOfSnapshot(demo.demo_snapshot_now),
    plan: planSettingsFromDemo(demo),
    overrides: {},
  };
}

/** Pure: overrides with `commodityId` set to `value` (rupiah per reference unit, positive safe integer). */
export function setOverride(
  overrides: Readonly<Record<string, number>>,
  commodityId: string,
  value: number,
): Record<string, number> {
  if (!Number.isSafeInteger(value) || value <= 0) throw new RangeError("override must be a positive safe integer");
  return { ...overrides, [commodityId]: value };
}

/** Pure: overrides without `commodityId`. */
export function resetOverride(
  overrides: Readonly<Record<string, number>>,
  commodityId: string,
): Record<string, number> {
  const next: Record<string, number> = { ...overrides };
  delete next[commodityId];
  return next;
}

export const profileStore = createStore<Profile | null>({
  key: "cukup.profile.v1",
  initial: null,
  validate: (raw) => {
    const parsed = profileSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  },
});

export const useProfile = () => profileStore.use();
