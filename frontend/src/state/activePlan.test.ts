/** polish-v2 task 4.1: unit tests for deriveActivePlan (Requirements 3.3, 3.6, 3.8). Fictional fixture. */

import { describe, expect, it } from "vitest";

import { rawInt } from "../lib/money";
import { planResponse } from "../lib/schemas";
import { deriveActivePlan } from "./activePlan";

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

const plan = planResponse.parse({
  currency: "IDR",
  price_snapshot_id: "snap-fiktif",
  period: "2026-11",
  province: "fiktif",
  plan: {
    slots: [],
    changes: [change("r1", "s1", 10_000), change("r2", "s2", 7_000)],
    total: 83_000,
    feasible: true,
    shortfall: 0,
    budget: 90_000,
    baseline_total: 100_000,
    total_savings: 17_000,
  },
});

describe("deriveActivePlan", () => {
  it("shows the baseline when nothing is accepted", () => {
    const view = deriveActivePlan(plan, [], { accepted: [], skipped: [] });
    expect(rawInt(view.totalForDisplay)).toBe(100_000);
    expect(view.suggestions).toHaveLength(2);
    expect(view.planVersion).toBe("");
  });

  it("subtracts only the accepted subset, once per Suggestion", () => {
    const one = { recipeId: "r2", ruleId: "s2" };
    const view = deriveActivePlan(plan, [], { accepted: [one, one, one], skipped: [] });
    expect(rawInt(view.totalForDisplay)).toBe(93_000);
    expect(view.accepted.map((c) => c.action_id)).toEqual(["swap:r2:s2"]);
    expect(view.suggestions.map((c) => c.action_id)).toEqual(["swap:r1:s1"]);
  });

  it("drops accepted Decisions the engine no longer reports", () => {
    const gone = { recipeId: "r9", ruleId: "s9" };
    const view = deriveActivePlan(plan, [], {
      accepted: [gone, { recipeId: "r1", ruleId: "s1" }],
      skipped: [{ recipeId: "r2", ruleId: "s2", period: "2026-11" }],
    });
    expect(view.dependentDecisionsDropped).toEqual([gone]);
    expect(rawInt(view.totalForDisplay)).toBe(90_000);
    expect(view.rejected.map((c) => c.action_id)).toEqual(["swap:r2:s2"]);
    expect(view.planVersion).toBe("swap:r1:s1");
  });
});
