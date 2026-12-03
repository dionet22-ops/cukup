/**
 * polish-v2 task 6.5.
 * **Property 10: Decision_Card primary action is enabled iff every required fact is present**
 * **Validates: Requirements 4.12**
 *
 * Fictional data only.
 */

import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { ActivePlanView, PlanChange } from "../../state/activePlan";
import { type DecisionCardFacts, decisionCardEnabled, decisionCardFacts } from "./decisionCard";

const money = fc.integer({ min: 0, max: 100_000_000 });
const period = fc.constantFrom("2026-02", "2026-03", "2026-11");
const maybe = <T>(a: fc.Arbitrary<T>) => fc.option(a, { nil: null });

const factsArb: fc.Arbitrary<DecisionCardFacts> = fc.record({
  mealCount: maybe(fc.integer({ min: 1, max: 90 })),
  mealPeriod: maybe(fc.record({ start: fc.constant("2026-03-01"), end: fc.constant("2026-03-09") })),
  potentialSavings: maybe(money),
  totalAfter: maybe(money),
  remainingGap: maybe(money),
}) as unknown as fc.Arbitrary<DecisionCardFacts>;

describe("Property 10: Decision_Card enablement", () => {
  it("is enabled iff no required fact is null", () => {
    fc.assert(
      fc.property(factsArb, (facts) => {
        const allPresent = Object.values(facts).every((v) => v !== null);
        expect(decisionCardEnabled(facts)).toBe(allPresent);
      }),
      { numRuns: 100 },
    );
  });

  it("built from complete engine data it is enabled; dropping any one fact disables it", () => {
    const keys = ["affected_meals", "first_day", "last_day", "savings", "view"] as const;
    fc.assert(
      fc.property(
        period,
        fc.integer({ min: 1, max: 90 }),
        fc.integer({ min: 0, max: 13 }),
        fc.integer({ min: 14, max: 27 }),
        money,
        money,
        money,
        fc.constantFrom(...keys),
        (p, meals, first, last, savings, total, gap, dropped) => {
          const change = {
            affected_meals: meals,
            first_day: first,
            last_day: last,
            savings,
          } as unknown as PlanChange;
          const view = { totalForDisplay: total, overBudgetBy: gap } as unknown as ActivePlanView;

          expect(decisionCardEnabled(decisionCardFacts(change, p, view))).toBe(true);

          const partial = { ...change } as Record<string, unknown>;
          if (dropped !== "view") partial[dropped] = null;
          const facts = decisionCardFacts(partial as unknown as PlanChange, p, dropped === "view" ? null : view);
          expect(decisionCardEnabled(facts)).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });
});
