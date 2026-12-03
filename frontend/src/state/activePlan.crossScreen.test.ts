/**
 * polish-v2 task 4.11: cross-screen consistency and recompute (Requirements 3.3, 3.6, 3.9).
 * Fictional fixtures only. Totals are integer engine values; nothing is recomputed from floats.
 */

import { describe, expect, it } from "vitest";

import { rawInt } from "../lib/money";
import { planResponse, shoppingResponse } from "../lib/schemas";
import { type ActivePlanView, deriveActivePlan } from "./activePlan";
import { createStore } from "./store";
import { acceptSwap, type SwapChoices, undoAccept } from "./swaps";

const change = (recipe: string, rule: string, savings: number) => ({
  action_id: `swap:${recipe}:${rule}`,
  kind: "swap" as const,
  savings,
  disruption: 1,
  description_id: "x",
  description_en: "x",
  recipe_id: recipe,
  from_commodity: "a",
  to_commodity: "b",
  rule_id: rule,
  slot_index: null,
  replacement_recipe_id: null,
});

const makePlan = (changes: ReturnType<typeof change>[]) =>
  planResponse.parse({
    currency: "IDR",
    price_snapshot_id: "snap-fiktif",
    period: "2026-11",
    province: "fiktif",
    plan: {
      slots: [],
      changes,
      total: 83_000,
      feasible: true,
      shortfall: 0,
      budget: 90_000,
      baseline_total: 100_000,
      total_savings: 17_000,
    },
  });

const plan = makePlan([change("r1", "s1", 10_000), change("r2", "s2", 7_000)]);

const shopping = shoppingResponse.parse({
  currency: "IDR",
  price_snapshot_id: "snap-fiktif",
  period: "2026-11",
  province: "fiktif",
  week_index: 0,
  days_in_week: 7,
  shopping_list: {
    lines: [
      {
        commodity_id: "tempe_fiktif",
        total_qty_base: 140,
        qty_family_base: 420,
        price_per_ref_unit: 20_000,
        cost: 8_400,
        source_tag: "fiktif",
        is_stale: false,
        badge: "official",
      },
    ],
    total: 8_400,
  },
});

const r1 = { recipeId: "r1", ruleId: "s1" };
const r2 = { recipeId: "r2", ruleId: "s2" };
const none: SwapChoices = { accepted: [], skipped: [] };

describe("recompute after undo (Requirement 3.6)", () => {
  it("accept both, undo one: the total follows the remaining Decision and the undone one is a Suggestion again", () => {
    let state = acceptSwap(acceptSwap(none, "r1", "s1"), "r2", "s2");
    expect(rawInt(deriveActivePlan(plan, [], state).totalForDisplay)).toBe(83_000);

    state = undoAccept(state, "r1", "s1");
    const view = deriveActivePlan(plan, [], state);
    expect(rawInt(view.totalForDisplay)).toBe(93_000);
    expect(view.accepted.map((c) => c.action_id)).toEqual(["swap:r2:s2"]);
    expect(view.suggestions.map((c) => c.action_id)).toEqual(["swap:r1:s1"]);
  });

  it("undo of every Decision restores the exact baseline view", () => {
    const base = deriveActivePlan(plan, [], none);
    let state = acceptSwap(acceptSwap(none, "r1", "s1"), "r2", "s2");
    state = undoAccept(undoAccept(state, "r2", "s2"), "r1", "s1");
    const view = deriveActivePlan(plan, [], state);
    expect(view.planVersion).toBe(base.planVersion);
    expect(rawInt(view.totalForDisplay)).toBe(rawInt(base.totalForDisplay));
  });

  it("a dependent Decision the engine no longer reports after the undo is discarded, not applied", () => {
    // After undoing r1 the engine re-plans and no longer offers r2 (it depended on r1).
    const replanned = makePlan([change("r1", "s1", 10_000)]);
    const state = acceptSwap(none, "r2", "s2");
    const view = deriveActivePlan(replanned, [], state);
    expect(view.dependentDecisionsDropped).toEqual([r2]);
    expect(view.accepted).toEqual([]);
    expect(rawInt(view.totalForDisplay)).toBe(100_000);
    expect(view.planVersion).toBe("");
  });
});

describe("failure handling keeps the previous plan (Requirement 3.9)", () => {
  it("a failing store write leaves the Decisions and the derived view unchanged", () => {
    const store = createStore<SwapChoices>({ initial: { accepted: [r1], skipped: [] } });
    const before = deriveActivePlan(plan, [], store.get());
    const failing = { ...store, update: () => { throw new Error("storage full"); } };

    expect(() => acceptSwap("r2", "s2", failing)).toThrow();
    expect(store.get().accepted).toEqual([r1]);
    const after = deriveActivePlan(plan, [], store.get());
    expect(after.planVersion).toBe(before.planVersion);
    expect(rawInt(after.totalForDisplay)).toBe(90_000);
  });

  it("deriving never mutates its inputs, so a failed refresh keeps showing the earlier view", () => {
    const state: SwapChoices = { accepted: [r1], skipped: [] };
    const snapshot = JSON.stringify(state);
    const planSnapshot = JSON.stringify(plan);
    const first = deriveActivePlan(plan, [shopping], state);
    deriveActivePlan(plan, [], state);
    expect(JSON.stringify(state)).toBe(snapshot);
    expect(JSON.stringify(plan)).toBe(planSnapshot);
    expect(first.shoppingByWeek.get(0)?.shopping_list.total).toBe(shopping.shopping_list.total);
  });
});

describe("same total on Rencana, Minggu, Uang and Bulan ini (Requirement 3.3)", () => {
  // Each screen calls deriveActivePlan with its own inputs (see Rencana, Minggu, Dompet, BulanIni).
  const screens: Record<string, (s: SwapChoices) => ActivePlanView> = {
    rencana: (s) => deriveActivePlan(plan, [], s),
    minggu: (s) => deriveActivePlan(plan, [shopping], s),
    uang: (s) => deriveActivePlan(plan, [], s),
    bulanIni: (s) => deriveActivePlan(plan, [], s),
  };

  const states: [string, SwapChoices, number][] = [
    ["nothing accepted", none, 100_000],
    ["one accepted", { accepted: [r1], skipped: [] }, 90_000],
    ["both accepted", { accepted: [r1, r2], skipped: [] }, 83_000],
    ["duplicate accept", { accepted: [r2, r2], skipped: [] }, 93_000],
    ["one rejected", { accepted: [r1], skipped: [{ ...r2, period: "2026-11" }] }, 90_000],
  ];

  for (const [name, state, expected] of states) {
    it(`shows one total and one plan version: ${name}`, () => {
      const views = Object.values(screens).map((f) => f(state));
      for (const v of views) {
        expect(rawInt(v.totalForDisplay)).toBe(expected);
        expect(v.planVersion).toBe(views[0]?.planVersion);
        expect(rawInt(v.overBudgetBy)).toBe(Math.max(0, expected - 90_000));
        expect(rawInt(v.balance)).toBe(Math.max(0, 90_000 - expected));
      }
    });
  }

  it("stays equal across screens after an undo", () => {
    const state = undoAccept({ accepted: [r1, r2], skipped: [] }, "r1", "s1");
    const totals = Object.values(screens).map((f) => rawInt(f(state).totalForDisplay));
    expect(new Set(totals)).toEqual(new Set([93_000]));
  });
});
