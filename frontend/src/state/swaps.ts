/** Accepted and skipped swaps, stored on the device (dapur-app Requirement 6.4, 6.5). */

import { z } from "zod";

import { createStore, type Store } from "./store";

const choice = z.object({ recipeId: z.string(), ruleId: z.string() });
export const swapsSchema = z.object({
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

/** Action id matching the engine's `action_id`: "swap:<recipeId>:<ruleId>". */
export const swapActionId = (recipeId: string, ruleId: string): string => `swap:${recipeId}:${ruleId}`;

/** Pure transition Suggested -> Accepted (idempotent). Leaves `skipped` untouched. */
export function acceptSwap(state: SwapChoices, recipeId: string, ruleId: string): SwapChoices;
/** Store-bound form: accepts the swap and clears a matching skip (default store: personal). */
export function acceptSwap(recipeId: string, ruleId: string, store?: Store<SwapChoices>): void;
export function acceptSwap(a: SwapChoices | string, b: string, c?: string | Store<SwapChoices>): SwapChoices | void {
  if (typeof a === "string") {
    const recipeId = a;
    const ruleId = b;
    const target = typeof c === "object" ? c : swapsStore;
    target.update((s) => ({
      accepted: [...s.accepted.filter((x) => !same(x, recipeId, ruleId)), { recipeId, ruleId }],
      skipped: s.skipped.filter((x) => !same(x, recipeId, ruleId)),
    }));
    return;
  }
  const ruleId = c as string;
  if (a.accepted.some((x) => same(x, b, ruleId))) return a;
  return { ...a, accepted: [...a.accepted, { recipeId: b, ruleId }] };
}

/** Pure transition Accepted -> Suggested (Batalkan). Leaves `skipped` untouched. */
export function undoAccept(state: SwapChoices, recipeId: string, ruleId: string): SwapChoices {
  return { ...state, accepted: state.accepted.filter((x) => !same(x, recipeId, ruleId)) };
}

export function skipSwap(recipeId: string, ruleId: string, period: string, store: Store<SwapChoices> = swapsStore): void {
  store.update((s) => ({
    accepted: s.accepted.filter((a) => !same(a, recipeId, ruleId)),
    skipped: [...s.skipped.filter((a) => !same(a, recipeId, ruleId)), { recipeId, ruleId, period }],
  }));
}

export function restoreSwap(recipeId: string, ruleId: string, store: Store<SwapChoices> = swapsStore): void {
  store.update((s) => ({
    accepted: s.accepted,
    skipped: s.skipped.filter((a) => !same(a, recipeId, ruleId)),
  }));
}

export const useSwaps = () => swapsStore.use();
