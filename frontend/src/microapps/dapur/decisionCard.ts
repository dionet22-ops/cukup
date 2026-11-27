/**
 * polish-v2 task 6.4 (Requirement 4): facts shown on the Rencana Decision_Card.
 *
 * Every number comes from Engine output: the change's `savings`, `affected_meals`, `first_day`,
 * `last_day`, and the Active_Plan view with this Suggestion accepted (`deriveActivePlan`, an exact
 * sum of engine integers). A missing fact stays `null`; nothing is estimated here.
 */

import type { Rupiah } from "../../lib/money";
import type { ActivePlanView, PlanChange } from "../../state/activePlan";

export type DecisionCardFacts = {
  mealCount: number | null;
  /** ISO dates (YYYY-MM-DD) of the first and last affected meal. */
  mealPeriod: { start: string; end: string } | null;
  potentialSavings: Rupiah | null;
  totalAfter: Rupiah | null;
  /** Total after the change minus the Cooking_Budget; zero when within budget. */
  remainingGap: Rupiah | null;
};

/** Requirement 4.12: "Terima perubahan" is enabled iff every required fact is present. */
export function decisionCardEnabled(facts: DecisionCardFacts): boolean {
  return (
    facts.mealCount !== null &&
    facts.mealPeriod !== null &&
    facts.potentialSavings !== null &&
    facts.totalAfter !== null &&
    facts.remainingGap !== null
  );
}

/** Calendar date of a 0-based plan day in a "YYYY-MM" period; null if outside the month. */
export function planDayDate(period: string, day: number): string | null {
  const m = /^(\d{4})-(\d{2})$/.exec(period);
  if (!m || !Number.isInteger(day) || day < 0) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day >= daysInMonth) return null;
  return `${m[1]}-${m[2]}-${String(day + 1).padStart(2, "0")}`;
}

/** Builds the facts from the engine change and the Active_Plan view with that change accepted. */
export function decisionCardFacts(
  change: PlanChange,
  period: string,
  afterView: ActivePlanView | null,
): DecisionCardFacts {
  const mealCount = typeof change.affected_meals === "number" && change.affected_meals > 0 ? change.affected_meals : null;
  const start = change.first_day == null ? null : planDayDate(period, change.first_day);
  const end = change.last_day == null ? null : planDayDate(period, change.last_day);
  return {
    mealCount,
    mealPeriod: start && end ? { start, end } : null,
    potentialSavings: change.savings ?? null,
    totalAfter: afterView ? afterView.totalForDisplay : null,
    remainingGap: afterView ? afterView.overBudgetBy : null,
  };
}
