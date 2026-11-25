/** Accepted and skipped swaps, stored on the device (dapur-app Requirement 6.4, 6.5). */

import { z } from "zod";

import { createStore } from "./store";

const choice = z.object({ recipeId: z.string(), ruleId: z.string() });
const swapsSchema = z.object({
  accepted: z.array(choice),
  skipped: z.array(choice.extend({ period: z.string() })),
});
export type SwapChoices = z.infer<typeof swapsSchema>;

export const swapsStore = createStore<SwapChoices>({
  key: "cukup.swaps.v1",
  initial: { accepted: [], skipped: [] },
  validate: (raw) => {
    const parsed = swapsSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  },
});

const same = (a: { recipeId: string; ruleId: string }, recipeId: string, ruleId: string) =>
  a.recipeId === recipeId && a.ruleId === ruleId;

export function acceptSwap(recipeId: string, ruleId: string): void {
  swapsStore.update((s) => ({
    accepted: [...s.accepted.filter((a) => !same(a, recipeId, ruleId)), { recipeId, ruleId }],
    skipped: s.skipped.filter((a) => !same(a, recipeId, ruleId)),
  }));
}

export function skipSwap(recipeId: string, ruleId: string, period: string): void {
  swapsStore.update((s) => ({
    accepted: s.accepted.filter((a) => !same(a, recipeId, ruleId)),
    skipped: [...s.skipped.filter((a) => !same(a, recipeId, ruleId)), { recipeId, ruleId, period }],
  }));
}

export function restoreSwap(recipeId: string, ruleId: string): void {
  swapsStore.update((s) => ({
    accepted: s.accepted,
    skipped: s.skipped.filter((a) => !same(a, recipeId, ruleId)),
  }));
}

export const useSwaps = () => swapsStore.use();
