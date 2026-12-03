/**
 * Metric definitions for the two money cards (polish-v2 C01, Requirements 2.1-2.3).
 * One source of truth: each card reads exactly one named engine field, with its own label and
 * scope, so a household value can never sit under the cooking-budget label again.
 * Labels are i18n keys; the frontend never computes these values.
 */

export type MetricId = "cooking_budget_balance" | "household_balance";

export interface MetricDefinition {
  id: MetricId;
  /** i18n key of the card label. */
  labelKey: string;
  /** i18n key of the scope line. */
  scopeKey: string;
  /** Period basis shown on the card (calendar month of the plan, YYYY-MM). */
  period: "plan_month";
  /** Engine dataclass and fields the value comes from. */
  field: { source: "BudgetImpact" | "BreathingRoom"; remaining: "remaining"; shortfall: "over_by" };
  /** API call that returns the value. */
  api: { method: "POST"; path: string; responseKey: "impact" | "breathing_room" };
}

export const METRICS: Readonly<Record<MetricId, MetricDefinition>> = {
  cooking_budget_balance: {
    id: "cooking_budget_balance",
    labelKey: "metric.cooking.label",
    scopeKey: "metric.cooking.scope",
    period: "plan_month",
    field: { source: "BudgetImpact", remaining: "remaining", shortfall: "over_by" },
    api: { method: "POST", path: "/api/v1/budget/impact", responseKey: "impact" },
  },
  household_balance: {
    id: "household_balance",
    labelKey: "metric.household.label",
    scopeKey: "metric.household.scope",
    period: "plan_month",
    field: { source: "BreathingRoom", remaining: "remaining", shortfall: "over_by" },
    api: { method: "POST", path: "/api/v1/dompet/breathing-room", responseKey: "breathing_room" },
  },
};
