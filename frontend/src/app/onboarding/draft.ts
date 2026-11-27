/**
 * Onboarding draft and validation (dapur-app Requirement 3). Values are what the user types;
 * the only checks are comparisons (envelope <= food budget, low <= high), no money arithmetic.
 */

import type { MessageKey } from "../../i18n";
import { groupDigits } from "../../lib/format";
import { parseAmount, parseCount } from "../../lib/input";
import type { DemoHousehold } from "../../lib/schemas";
import {
  DEFAULT_CHILD_FACTOR,
  DEFAULT_WORK_HOURS,
  type PlanSettings,
  type Profile,
  profileFromDemo,
} from "../../state/profile";

export const PROVINCES = [
  "nasional",
  "banten",
  "dki_jakarta",
  "jawa_barat",
  "jawa_tengah",
  "di_yogyakarta",
  "jawa_timur",
] as const;

/** Planner settings for typed households (same as the confirmed demo settings). */
export const DEFAULT_PLAN: PlanSettings = {
  days: 30,
  slotsPerDay: 2,
  maxPerWeek: 3,
  staples: [{ commodityId: "beras_medium_1", qtyBasePerPortionPerDay: 150 }],
};

export const STEP_COUNT = 5;
export const MAX_PEOPLE = 20;

export interface Draft {
  province: string | null;
  adults: number;
  children: number;
  childFactorPermille: number;
  foodBudget: string;
  envelope: string;
  favorites: string[];
  incomeRange: boolean;
  incomeLow: string;
  incomeHigh: string;
  installmentsRange: boolean;
  installmentsLow: string;
  installmentsHigh: string;
  workHours: string;
  overrides: Record<string, number>;
  plan: PlanSettings;
}

export function emptyDraft(): Draft {
  return {
    province: null,
    adults: 2,
    children: 0,
    childFactorPermille: DEFAULT_CHILD_FACTOR,
    foodBudget: "",
    envelope: "",
    favorites: [],
    incomeRange: false,
    incomeLow: "",
    incomeHigh: "",
    installmentsRange: false,
    installmentsLow: "",
    installmentsHigh: "",
    workHours: String(DEFAULT_WORK_HOURS),
    overrides: {},
    plan: DEFAULT_PLAN,
  };
}

const typed = (n: number) => groupDigits(n);

export function draftFromProfile(p: Profile): Draft {
  return {
    province: p.province,
    adults: p.adults,
    children: p.children,
    childFactorPermille: p.childFactorPermille,
    foodBudget: typed(p.foodBudget),
    envelope: typed(p.laukSayurEnvelope),
    favorites: [...p.favoriteRecipeIds],
    incomeRange: p.income ? p.income.low !== p.income.high : false,
    incomeLow: p.income ? typed(p.income.low) : "",
    incomeHigh: p.income ? typed(p.income.high) : "",
    installmentsRange: p.installments ? p.installments.low !== p.installments.high : false,
    installmentsLow: p.installments ? typed(p.installments.low) : "",
    installmentsHigh: p.installments ? typed(p.installments.high) : "",
    workHours: String(p.workHoursPerMonth),
    overrides: { ...p.overrides },
    plan: p.plan,
  };
}

/** Prefill from the fictional demo household (Requirement 3.6). */
export function draftFromDemo(demo: DemoHousehold): Draft {
  return draftFromProfile(profileFromDemo(demo));
}

function moneyFieldsEmpty(d: Draft): boolean {
  return [d.incomeLow, d.incomeHigh, d.installmentsLow, d.installmentsHigh].every((v) => v.trim() === "");
}

function readRange(rangeMode: boolean, low: string, high: string): { low: number; high: number } | null {
  const lo = parseAmount(low);
  const hi = rangeMode ? parseAmount(high) : lo;
  if (lo === null || hi === null) return null;
  return { low: lo, high: hi };
}

/** Error message key for a step, or null when the step is complete. */
export function validateStep(step: number, d: Draft): MessageKey | null {
  switch (step) {
    case 0:
      return d.province ? null : "onb.province.error";
    case 1:
      return d.adults > 0 || d.children > 0 ? null : "onb.household.error";
    case 2: {
      const food = parseAmount(d.foodBudget);
      const envelope = parseAmount(d.envelope);
      if (food === null || envelope === null || food === 0 || envelope === 0) return "onb.budget.required";
      return envelope > food ? "onb.budget.tooBig" : null;
    }
    case 3:
      return d.favorites.length > 0 ? null : "onb.dishes.error";
    case 4: {
      const hours = parseCount(d.workHours);
      if (hours === null || hours < 1 || hours > 744) return "onb.workHours.error";
      if (moneyFieldsEmpty(d)) return null;
      const income = readRange(d.incomeRange, d.incomeLow, d.incomeHigh);
      const installments = readRange(d.installmentsRange, d.installmentsLow, d.installmentsHigh);
      if (!income || !installments) return "onb.money.pairError";
      if (income.low > income.high || installments.low > installments.high) return "onb.money.rangeError";
      return null;
    }
    default:
      return null;
  }
}

/** Build the stored profile. `skipMoney` drops income and installments (step 5 skipped). */
export function toProfile(d: Draft, periods: { prev: string; now: string }, skipMoney: boolean): Profile {
  const keepMoney = !skipMoney && !moneyFieldsEmpty(d);
  const hours = parseCount(d.workHours);
  return {
    version: 1,
    province: d.province ?? "nasional",
    adults: d.adults,
    children: d.children,
    childFactorPermille: d.childFactorPermille,
    foodBudget: parseAmount(d.foodBudget) ?? 0,
    laukSayurEnvelope: parseAmount(d.envelope) ?? 0,
    favoriteRecipeIds: [...d.favorites],
    income: keepMoney ? readRange(d.incomeRange, d.incomeLow, d.incomeHigh) : null,
    installments: keepMoney ? readRange(d.installmentsRange, d.installmentsLow, d.installmentsHigh) : null,
    workHoursPerMonth: hours !== null && hours >= 1 && hours <= 744 ? hours : DEFAULT_WORK_HOURS,
    periodPrev: periods.prev,
    periodNow: periods.now,
    plan: d.plan,
    overrides: { ...d.overrides },
  };
}

export type RecalcArea = "prices" | "portions" | "budget" | "dishes" | "balance";

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|");

/**
 * Which groups of computed values change if `d` replaces `existing` (polish-v2 Requirement 11.9).
 * Only comparisons; no money arithmetic. Decisions, overrides and wishlist are never in this list:
 * saving keeps them.
 */
export function changedAreas(existing: Profile, d: Draft): RecalcArea[] {
  const next = toProfile(d, { prev: existing.periodPrev, now: existing.periodNow }, false);
  const areas: RecalcArea[] = [];
  if (next.province !== existing.province) areas.push("prices");
  if (next.adults !== existing.adults || next.children !== existing.children) areas.push("portions");
  if (next.foodBudget !== existing.foodBudget || next.laukSayurEnvelope !== existing.laukSayurEnvelope) areas.push("budget");
  if (!sameList(next.favoriteRecipeIds, existing.favoriteRecipeIds)) areas.push("dishes");
  if (
    JSON.stringify(next.income) !== JSON.stringify(existing.income) ||
    JSON.stringify(next.installments) !== JSON.stringify(existing.installments) ||
    next.workHoursPerMonth !== existing.workHoursPerMonth
  )
    areas.push("balance");
  return areas;
}
