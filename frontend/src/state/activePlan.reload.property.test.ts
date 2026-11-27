/**
 * polish-v2 task 4.6 (fast-check, >= 100 runs).
 *
 * Feature: polish-v2, Property 9: Reload reproduces the same Active_Plan from recorded Decisions
 * **Validates: Requirements 3.7**
 */

import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";

import { planResponse } from "../lib/schemas";
import { deriveActivePlan } from "./activePlan";
import { acceptSwap, restoreSwap, skipSwap, swapsStore, undoAccept } from "./swaps";

const KEY = "cukup.swaps.v1";
const POOL = 6;

const change = (i: number, savings: number) => ({
  action_id: `swap:r${i}:s${i}`,
  kind: "swap" as const,
  savings,
  disruption: 1,
  description_id: "x",
  description_en: "x",
  recipe_id: `r${i}`,
  from_commodity: "a",
  to_commodity: "b",
  rule_id: `s${i}`,
  slot_index: null,
  replacement_recipe_id: null,
});

const makePlan = (savings: number[]) => {
  const total = savings.reduce((a, b) => a + b, 0);
  return planResponse.parse({
    currency: "IDR",
    price_snapshot_id: "snap-fiktif",
    period: "2026-11",
    province: "fiktif",
    plan: {
      slots: [],
      changes: savings.map((s, i) => change(i, s)),
      total: 1_000_000 - total,
      feasible: true,
      shortfall: 0,
      budget: 900_000,
      baseline_total: 1_000_000,
      total_savings: total,
    },
  });
};

type Op = { kind: "accept" | "reject" | "undo" | "restore"; i: number };

const opArb = fc.record({
  kind: fc.constantFrom<Op["kind"]>("accept", "reject", "undo", "restore"),
  // index POOL.. refers to a Decision the engine does not report
  i: fc.integer({ min: 0, max: POOL + 1 }),
});

function apply(op: Op): void {
  const recipeId = `r${op.i}`;
  const ruleId = `s${op.i}`;
  if (op.kind === "accept") acceptSwap(recipeId, ruleId);
  else if (op.kind === "reject") skipSwap(recipeId, ruleId, "2026-11");
  else if (op.kind === "undo") swapsStore.update((s) => undoAccept(s, recipeId, ruleId));
  else restoreSwap(recipeId, ruleId);
}

describe("Property 9: reload reproduces the same Active_Plan", () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
    swapsStore.set({ accepted: [], skipped: [] });
  });

  it("deriveActivePlan is identical before and after persisting and reloading swapsStore", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 100_000 }), { minLength: POOL, maxLength: POOL }),
        fc.array(opArb, { maxLength: 30 }),
        (savings, ops) => {
          globalThis.localStorage.clear();
          swapsStore.set({ accepted: [], skipped: [] });
          const plan = makePlan(savings);

          for (const op of ops) apply(op);

          const before = deriveActivePlan(plan, [], swapsStore.get());
          const persisted = globalThis.localStorage.getItem(KEY);

          // Simulate reload / navigation: discard in-memory state, re-read from storage.
          swapsStore.set({ accepted: [{ recipeId: "zz", ruleId: "zz" }], skipped: [] });
          globalThis.localStorage.setItem(KEY, persisted ?? "");
          swapsStore.reload();

          const after = deriveActivePlan(plan, [], swapsStore.get());
          expect(after).toEqual(before);
          expect(after.totalForDisplay).toEqual(before.totalForDisplay);
          expect(after.planVersion).toBe(before.planVersion);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("an empty store reloads to the baseline plan", () => {
    const plan = makePlan([10, 20, 30, 40, 50, 60]);
    swapsStore.reload();
    expect(deriveActivePlan(plan, [], swapsStore.get()).planVersion).toBe("");
  });
});
