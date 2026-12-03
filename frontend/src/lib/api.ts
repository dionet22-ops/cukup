/**
 * Typed API client (dapur-app task 11). The only place that talks to the backend.
 *
 * - Live: fetch `/api/v1/*` (Vite proxies to the backend).
 * - Offline demo: answers come from the pre-generated demo bundle (`public/demo-bundle/`), either
 *   always (demo build, `--mode demo` or VITE_OFFLINE_DEMO=1) or as a fallback when the network
 *   fails. Requests the bundle does not contain raise `OfflineMiss`; nothing is invented.
 * - Every response is validated; money fields become opaque types (see lib/money.ts).
 */

import type { z } from "zod";

import type { Profile } from "../state/profile";
import { offlineStore } from "../state/offline";
import { activeSwapsStore } from "../state/activeSlot";
import type { ScheduleSlot } from "../state/schedule";
import type { SwapChoices } from "../state/swaps";
import { keyFor, withQuery } from "./canonical";
import type { Lang } from "./format";
import { type Rupiah, rawInt } from "./money";
import * as S from "./schemas";

// --------------------------------------------------------------------------- errors

export class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** HTTP 409: these ingredients have no price; the user can enter their own. */
export class MissingPriceApiError extends ApiError {
  readonly commodityIds: string[];
  constructor(commodityIds: string[]) {
    super(`missing prices: ${commodityIds.join(", ")}`);
    this.commodityIds = commodityIds;
  }
}

export interface ValidationIssue {
  loc: (string | number)[];
  msg: string;
}

/** HTTP 422 with field-level messages. */
export class ValidationApiError extends ApiError {
  readonly issues: ValidationIssue[];
  constructor(issues: ValidationIssue[]) {
    super(issues.map((i) => i.msg).join("; "));
    this.issues = issues;
  }
}

export class HttpError extends ApiError {
  readonly status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

/** The response did not match the expected shape (for example a non-integer money value). */
export class ParseError extends ApiError {}

/** No connection and the offline demo bundle has no answer for this request. */
export class OfflineMiss extends ApiError {}

/** The request did not complete within the timeout (polish-v2 Requirement 13.2). */
export class TimeoutApiError extends ApiError {}

export const REQUEST_TIMEOUT_MS = 10_000;

// --------------------------------------------------------------------------- transport

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

interface ApiConfig {
  fetch: FetchLike;
  bundleBase: string;
  offlineOnly: boolean;
  timeoutMs: number;
}

const defaultConfig = (): ApiConfig => ({
  timeoutMs: REQUEST_TIMEOUT_MS,
  fetch: (input, init) => fetch(input, init),
  bundleBase: `${import.meta.env.BASE_URL}demo-bundle/`,
  offlineOnly: import.meta.env.MODE === "demo" || import.meta.env.VITE_OFFLINE_DEMO === "1",
});

let config = defaultConfig();
let indexPromise: Promise<BundleIndex | null> | null = null;

interface BundleIndex {
  price_snapshot_now?: string;
  entries: Record<string, { file: string; status: number }>;
}

/** Replace transport settings (tests). */
export function configureApi(partial: Partial<ApiConfig>): void {
  config = { ...config, ...partial };
  indexPromise = null;
}

export function resetApi(): void {
  config = defaultConfig();
  indexPromise = null;
}

export const isOfflineOnlyBuild = (): boolean => config.offlineOnly;

function loadIndex(): Promise<BundleIndex | null> {
  if (!indexPromise) {
    indexPromise = config
      .fetch(`${config.bundleBase}index.json`)
      .then((res) => (res.ok ? (res.json() as Promise<BundleIndex>) : null))
      .catch(() => null);
  }
  return indexPromise;
}

/** Snapshot id the demo bundle was generated from (for the offline indicator). */
export async function demoSnapshotId(): Promise<string | null> {
  return (await loadIndex())?.price_snapshot_now ?? null;
}

async function fromBundle(key: string): Promise<unknown> {
  const entry = (await loadIndex())?.entries[key];
  if (!entry) throw new OfflineMiss(key);
  let res: Response;
  try {
    res = await config.fetch(`${config.bundleBase}${entry.file}`);
  } catch {
    throw new OfflineMiss(key);
  }
  if (!res.ok) throw new OfflineMiss(key);
  offlineStore.set(true);
  if (entry.status === 409) {
    // The Engine's real `missing_price` refusal, stored by the bundle generator (buku-resep 2).
    const parsed = S.missingPriceBody.safeParse(await res.json());
    if (parsed.success) throw new MissingPriceApiError(parsed.data.detail.commodity_ids);
    throw new OfflineMiss(key);
  }
  if (entry.status !== 200) throw new OfflineMiss(key);
  return res.json();
}

async function errorFrom(res: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (res.status === 409) {
    const parsed = S.missingPriceBody.safeParse(body);
    if (parsed.success) return new MissingPriceApiError(parsed.data.detail.commodity_ids);
  }
  if (res.status === 422) {
    const parsed = S.validationBody.safeParse(body);
    if (parsed.success) {
      return new ValidationApiError(parsed.data.detail.map((d) => ({ loc: d.loc, msg: d.msg })));
    }
  }
  return new HttpError(res.status);
}

export interface ApiResult<T> {
  data: T;
  /** The JSON exactly as received (used as explain facts, never re-computed). */
  raw: unknown;
}

function parse<T extends z.ZodTypeAny>(schema: T, raw: unknown): z.output<T> {
  try {
    const result = schema.safeParse(raw);
    if (!result.success) throw new ParseError(result.error.message);
    return result.data;
  } catch (error) {
    if (error instanceof ParseError) throw error;
    throw new ParseError(String(error));
  }
}

async function call<T extends z.ZodTypeAny>(
  schema: T,
  method: "GET" | "POST",
  path: string,
  body?: unknown,
): Promise<ApiResult<z.output<T>>> {
  const key = keyFor(method, path, body);
  let raw: unknown;
  if (config.offlineOnly) {
    raw = await fromBundle(key);
  } else {
    let res: Response | null;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new TimeoutApiError(`timeout after ${config.timeoutMs} ms`));
      }, config.timeoutMs);
    });
    try {
      res = await Promise.race([
        config.fetch(path, {
          method,
          headers: body === undefined ? undefined : { "Content-Type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        }),
        timeout,
      ]);
    } catch (error) {
      if (error instanceof TimeoutApiError) throw error;
      res = null;
    } finally {
      clearTimeout(timer);
    }
    if (res === null) {
      raw = await fromBundle(key);
    } else {
      if (!res.ok) throw await errorFrom(res);
      offlineStore.set(false);
      try {
        raw = await res.json();
      } catch {
        throw new ParseError("response is not JSON");
      }
    }
  }
  return { data: parse(schema, raw), raw };
}

// --------------------------------------------------------------------------- request bodies

const API = "/api/v1";

export function householdBody(p: Profile) {
  return { adults: p.adults, children: p.children, child_factor_permille: p.childFactorPermille };
}

export function rankingBody(p: Profile) {
  return {
    household: householdBody(p),
    recipe_ids: p.favoriteRecipeIds,
    province: p.province,
    period_prev: p.periodPrev,
    period_now: p.periodNow,
    user_overrides: p.overrides,
  };
}

export function deltaBody(p: Profile) {
  return {
    household: householdBody(p),
    province: p.province,
    period_prev: p.periodPrev,
    period_now: p.periodNow,
    user_overrides: p.overrides,
  };
}

export function swapsBody(p: Profile, recipeId: string) {
  return {
    household: householdBody(p),
    recipe_id: recipeId,
    province: p.province,
    period: p.periodNow,
    user_overrides: p.overrides,
  };
}

export function planBody(p: Profile) {
  return {
    household: householdBody(p),
    province: p.province,
    period: p.periodNow,
    favorite_recipe_ids: p.favoriteRecipeIds,
    days: p.plan.days,
    slots_per_day: p.plan.slotsPerDay,
    max_per_week: p.plan.maxPerWeek,
    budget: p.laukSayurEnvelope,
    staples: p.plan.staples.map((s) => ({
      commodity_id: s.commodityId,
      qty_base_per_portion_per_day: s.qtyBasePerPortionPerDay,
    })),
    user_overrides: p.overrides,
  };
}

/** Breathing Room request; `spend` is the plan total returned by the engine. */
export function breathingRoomBody(p: Profile, spend: Rupiah) {
  if (!p.income || !p.installments) throw new Error("income and installments are required");
  return {
    income_low: p.income.low,
    income_high: p.income.high,
    installments_low: p.installments.low,
    installments_high: p.installments.high,
    food_budget: p.foodBudget,
    lauk_sayur_envelope: p.laukSayurEnvelope,
    lauk_sayur_spend: rawInt(spend),
  };
}

// --------------------------------------------------------------------------- endpoints

export const getRecipes = () => call(S.recipesResponse, "GET", `${API}/recipes`);
export const getCommodities = () => call(S.commoditiesResponse, "GET", `${API}/commodities`);
export const getDemoHousehold = () => call(S.demoHouseholdResponse, "GET", `${API}/demo/household`);
export const getPrices = (province: string, period: string) =>
  call(S.pricesResponse, "GET", withQuery(`${API}/prices`, { province, period }));

export const postRanking = (p: Profile) =>
  call(S.rankingResponse, "POST", `${API}/dishes/ranking`, rankingBody(p));
/**
 * Buku Resep grid: Engine cost now/prev of every recipe (ids in `GET /recipes` order, which the
 * demo bundle holds). Unpriced dishes come back in `unpriced`, never as an error.
 */
export const postRecipeBook = (p: Profile, recipeIds: readonly string[]) =>
  call(S.rankingResponse, "POST", `${API}/dishes/ranking`, { ...rankingBody(p), recipe_ids: [...recipeIds] });
export const postDelta = (p: Profile, recipeId: string) =>
  call(S.deltaResponse, "POST", `${API}/dishes/${encodeURIComponent(recipeId)}/delta`, deltaBody(p));
export const postSwaps = (p: Profile, recipeId: string) =>
  call(S.swapsResponse, "POST", `${API}/swaps/evaluate`, swapsBody(p, recipeId));
export const postMonthlyImpact = (p: Profile, recipeId: string, ruleId: string) =>
  call(S.monthlyImpactResponse, "POST", `${API}/swaps/monthly-impact`, {
    plan: planBody(p),
    recipe_id: recipeId,
    rule_id: ruleId,
  });
export const postPlan = (p: Profile) => call(S.planResponse, "POST", `${API}/plan`, planBody(p));
/** Sorted swap action ids ("swap:<recipe>:<rule>") from the swaps store; the shopping-list key part. */
export function acceptedSwapIds(choices: SwapChoices = activeSwapsStore().get()): string[] {
  return choices.accepted.map((a) => `swap:${a.recipeId}:${a.ruleId}`).sort();
}

/**
 * `accepted` is always an explicit sorted list (default: from the swaps store; [] means none),
 * matching the demo-bundle generator. Pass `null` to omit the field (backend: all planner swaps).
 */
export const postShoppingList = (
  p: Profile,
  weekIndex: number,
  accepted: readonly string[] | null = acceptedSwapIds(),
) =>
  call(S.shoppingResponse, "POST", `${API}/plan/shopping-list`, {
    plan: planBody(p),
    week_index: weekIndex,
    ...(accepted === null ? {} : { accepted_swaps: [...accepted].sort() }),
  });
export const postMarketMovers = (p: Profile) =>
  call(S.moversResponse, "POST", `${API}/market/movers`, {
    plan: planBody(p),
    period_prev: p.periodPrev,
  });
export const postBreathingRoom = (p: Profile, spend: Rupiah) =>
  call(S.breathingRoomResponse, "POST", `${API}/dompet/breathing-room`, breathingRoomBody(p, spend));
/** Cooking_Budget_Balance: plan total (from the engine) against the lauk & sayur envelope. */
export const postBudgetImpact = (p: Profile, planTotal: Rupiah) =>
  call(S.budgetImpactResponse, "POST", `${API}/budget/impact`, {
    plan_total: rawInt(planTotal),
    food_envelope: p.laukSayurEnvelope,
  });
export const postHoursOfWork = (
  monthlyIncome: number,
  workHoursPerMonth: number,
  items: { id: string; price: number }[],
) =>
  call(S.hoursResponse, "POST", `${API}/tunda/hours-of-work`, {
    monthly_income: monthlyIncome,
    work_hours_per_month: workHoursPerMonth,
    items,
  });
const slotsBody = (slots: readonly ScheduleSlot[]) =>
  slots.map((s) => ({ date: s.date, meal: s.meal, recipe_id: s.recipeId, portions: s.portions }));

/** Request body of `/schedule/cost`; `compare_to` is omitted unless given. */
export function scheduleCostBody(p: Profile, slots: readonly ScheduleSlot[], compareTo?: readonly ScheduleSlot[]) {
  return {
    household: householdBody(p),
    province: p.province,
    period: p.periodNow,
    slots: slotsBody(slots),
    ...(compareTo === undefined ? {} : { compare_to: slotsBody(compareTo) }),
    user_overrides: p.overrides,
  };
}

/** Request body of `/schedule/needs`; `owned` is omitted unless the user confirmed the subtraction. */
export function scheduleNeedsBody(p: Profile, slots: readonly ScheduleSlot[], owned?: readonly string[]) {
  return {
    household: householdBody(p),
    province: p.province,
    period: p.periodNow,
    slots: slotsBody(slots),
    ...(owned === undefined ? {} : { owned: [...owned].sort() }),
    user_overrides: p.overrides,
  };
}

/** Engine cost of a schedule; with `compareTo` the response carries the Engine `delta`. */
export const postScheduleCost = (p: Profile, slots: readonly ScheduleSlot[], compareTo?: readonly ScheduleSlot[]) =>
  call(S.scheduleCostResponse, "POST", `${API}/schedule/cost`, scheduleCostBody(p, slots, compareTo));
/** Needs list of a schedule. Pass `owned` only after the user confirmed the stock subtraction. */
export const postScheduleNeeds = (p: Profile, slots: readonly ScheduleSlot[], owned?: readonly string[]) =>
  call(S.scheduleNeedsResponse, "POST", `${API}/schedule/needs`, scheduleNeedsBody(p, slots, owned));
/**
 * Kitchen budget minus actual spend. `purchases` are the recorded amounts (whole rupiah as entered);
 * the Engine adds them up and returns `actual_spend`, so the frontend never sums money.
 */
export const postBudgetRemaining = (budget: number, purchases: readonly number[] = []) =>
  call(S.budgetRemainingResponse, "POST", `${API}/budget/remaining`, {
    budget,
    purchases: [...purchases],
  });
export const postExplain = (kind: "dish_delta" | "plan" | "market_movers" | "budget_impact", facts: unknown, lang: Lang) =>
  call(S.explainResponse, "POST", `${API}/explain`, { kind, facts, lang });
