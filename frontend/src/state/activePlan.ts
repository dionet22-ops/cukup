/**
 * polish-v2 task 4.1 (Requirement 3, design "Active-plan state model (C03)").
 *
 * One Active_Plan view derived from the `/plan` response, the per-week `/plan/shopping-list`
 * responses and the recorded swap Decisions in `swapsStore`. Pure: no I/O, no store access.
 *
 * Total: the engine guarantees `total == baseline_total - sum(change.savings)` for the changes it
 * applied, and each change carries its own engine-computed integer savings. The total implied by
 * the user's accepted subset is therefore `baseline_total - sum(savings of accepted changes)`, an
 * exact integer sum of engine values (no rounding, no estimates), never the planner's greedy total.
 */

import type { z } from "zod";

import { type Rupiah, rawInt, rupiahFromApi } from "../lib/money";
import type { planResponse, shoppingResponse } from "../lib/schemas";
import { type SwapChoices, swapActionId } from "./swaps";

type PlanResponse = z.infer<typeof planResponse>;
type ShoppingResponse = z.infer<typeof shoppingResponse>;
export type PlanChange = PlanResponse["plan"]["changes"][number];
type Choice = SwapChoices["accepted"][number];

export type ActivePlanView = {
  /** Identifies the accepted subset: sorted accepted action ids joined by ",". "" when none. */
  planVersion: string;
  baselineTotal: Rupiah;
  /** Sum of the engine savings of the accepted changes (baselineTotal - totalForDisplay). */
  acceptedSavings: Rupiah;
  /** Baseline minus the savings of the accepted changes only. */
  totalForDisplay: Rupiah;
  budget: Rupiah;
  /** Total minus budget when the total exceeds the budget, else 0 (Requirement 3.12). */
  overBudgetBy: Rupiah;
  /** Budget minus total when the total is within the budget, else 0 (Requirement 4.8). */
  balance: Rupiah;
  /** Engine changes whose Decision is accepted, each once (idempotent), in engine order. */
  accepted: PlanChange[];
  /** Engine changes with no Decision yet: still only Suggestions. */
  suggestions: PlanChange[];
  /** Engine changes the user rejected. */
  rejected: PlanChange[];
  /** Accepted Decisions the engine no longer reports (e.g. after an undo or a re-plan); not applied. */
  dependentDecisionsDropped: Choice[];
  /** Shopping lists per week index, as returned by the engine for this accepted subset. */
  shoppingByWeek: Map<number, ShoppingResponse>;
};

export function deriveActivePlan(
  plan: PlanResponse,
  shoppingResponses: readonly ShoppingResponse[],
  decisions: SwapChoices,
): ActivePlanView {
  const acceptedIds = new Set(decisions.accepted.map((d) => swapActionId(d.recipeId, d.ruleId)));
  const rejectedIds = new Set(decisions.skipped.map((d) => swapActionId(d.recipeId, d.ruleId)));

  const seen = new Set<string>();
  const accepted: PlanChange[] = [];
  const suggestions: PlanChange[] = [];
  const rejected: PlanChange[] = [];
  for (const change of plan.plan.changes) {
    if (seen.has(change.action_id)) continue;
    seen.add(change.action_id);
    if (acceptedIds.has(change.action_id)) accepted.push(change);
    else if (rejectedIds.has(change.action_id)) rejected.push(change);
    else suggestions.push(change);
  }

  // Recompute after undo or re-plan: a Decision the engine does not report is invalid and dropped.
  const keptIds = new Set<string>();
  const dependentDecisionsDropped: Choice[] = [];
  for (const d of decisions.accepted) {
    const id = swapActionId(d.recipeId, d.ruleId);
    if (!seen.has(id)) dependentDecisionsDropped.push(d);
    else keptIds.add(id);
  }

  const savings = accepted.reduce((sum, c) => sum + rawInt(c.savings), 0);
  const shoppingByWeek = new Map<number, ShoppingResponse>();
  for (const s of shoppingResponses) shoppingByWeek.set(s.week_index, s);

  const total = rawInt(plan.plan.baseline_total) - savings;
  const budget = rawInt(plan.plan.budget);

  return {
    planVersion: [...keptIds].sort().join(","),
    baselineTotal: plan.plan.baseline_total,
    acceptedSavings: rupiahFromApi(savings),
    totalForDisplay: rupiahFromApi(total),
    budget: plan.plan.budget,
    overBudgetBy: rupiahFromApi(Math.max(0, total - budget)),
    balance: rupiahFromApi(Math.max(0, budget - total)),
    accepted,
    suggestions,
    rejected,
    dependentDecisionsDropped,
    shoppingByWeek,
  };
}

export type DishSwaps = { recipeId: string; savings: Rupiah; changes: PlanChange[] };

/** Accepted swap changes grouped per dish (engine order); savings are exact sums of engine integers. */
export function acceptedSwapsByDish(accepted: readonly PlanChange[]): DishSwaps[] {
  const groups: { recipeId: string; savings: number; changes: PlanChange[] }[] = [];
  for (const change of accepted) {
    if (change.kind !== "swap" || !change.recipe_id) continue;
    let group = groups.find((g) => g.recipeId === change.recipe_id);
    if (!group) {
      group = { recipeId: change.recipe_id, savings: 0, changes: [] };
      groups.push(group);
    }
    group.changes.push(change);
    group.savings += rawInt(change.savings);
  }
  return groups.map((g) => ({ ...g, savings: rupiahFromApi(g.savings) }));
}
