/**
 * Demo_Slot: a second storage namespace (`cukup.demo.*`) for the fictional demo household
 * (polish-v2 Requirement 11). Demo values are never written to the personal keys
 * (`cukup.profile.v1`, `cukup.swaps.v1`, `cukup.wishlist.v1`, `cukup.overrides.v1`).
 */

import { z } from "zod";

import { writeJson } from "../lib/storage";
import { profileSchema, type Profile } from "./profile";
import { createStore } from "./store";
import { swapsSchema, type SwapChoices } from "./swaps";
import { itemSchema, type WishItem } from "./wishlist";

export const DEMO_KEYS = {
  active: "cukup.demo.active.v1",
  profile: "cukup.demo.profile.v1",
  swaps: "cukup.demo.swaps.v1",
  wishlist: "cukup.demo.wishlist.v1",
  overrides: "cukup.demo.overrides.v1",
} as const;

const EMPTY_SWAPS: SwapChoices = { accepted: [], skipped: [] };
const overridesSchema = z.record(z.string(), z.number().int().positive().refine(Number.isSafeInteger));

export const isDemoActiveStore = createStore<boolean>({
  key: DEMO_KEYS.active,
  initial: false,
  validate: (raw) => (typeof raw === "boolean" ? raw : null),
});

export const demoProfileStore = createStore<Profile | null>({
  key: DEMO_KEYS.profile,
  initial: null,
  validate: (raw) => {
    const parsed = profileSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  },
});

export const demoSwapsStore = createStore<SwapChoices>({
  key: DEMO_KEYS.swaps,
  initial: EMPTY_SWAPS,
  validate: (raw) => {
    const parsed = swapsSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  },
});

export const demoWishlistStore = createStore<WishItem[]>({
  key: DEMO_KEYS.wishlist,
  initial: [],
  validate: (raw) => {
    const parsed = z.array(itemSchema).safeParse(raw);
    return parsed.success ? parsed.data : null;
  },
});

export const demoOverridesStore = createStore<Record<string, number>>({
  key: DEMO_KEYS.overrides,
  initial: {},
  validate: (raw) => {
    const parsed = overridesSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  },
});

export const useIsDemoActive = () => isDemoActiveStore.use();

function clearDemoData(): void {
  demoProfileStore.set(null);
  demoSwapsStore.set(EMPTY_SWAPS);
  demoWishlistStore.set([]);
  demoOverridesStore.set({});
  // Remove the keys instead of leaving empty values behind.
  writeJson(DEMO_KEYS.swaps, null);
  writeJson(DEMO_KEYS.wishlist, null);
  writeJson(DEMO_KEYS.overrides, null);
}

/** i18n key of the message to show when a Demo_Slot write fails (Requirement 11.10). */
export const DEMO_WRITE_ERROR_KEY = "demoError.write";

export type DemoResult = { ok: true } | { ok: false; errorKey: typeof DEMO_WRITE_ERROR_KEY };

/** Last Demo_Slot write failure (null when none). Screens may show `t(errorKey)` and stay put. */
export const demoErrorStore = createStore<typeof DEMO_WRITE_ERROR_KEY | null>({ initial: null });

/** Write that reports failure (the shared writeJson swallows errors). Touches demo keys only. */
function strictWrite(key: string, value: unknown): boolean {
  if (!key.startsWith("cukup.demo.")) return false;
  try {
    globalThis.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function removeDemoKeys(): void {
  for (const key of Object.values(DEMO_KEYS)) {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      // Nothing more can be done; personal keys are never touched here.
    }
  }
}

/**
 * Start a fresh Demo_Slot with the given fictional profile. Personal storage is not touched.
 * On a write failure the partial demo keys are removed, the demo stays inactive, and the
 * caller gets `{ ok: false, errorKey }` so the user can stay on the originating screen.
 */
export function enterDemo(demoProfile: Profile): DemoResult {
  const copy = { ...demoProfile, overrides: { ...demoProfile.overrides } };
  clearDemoData();
  if (!strictWrite(DEMO_KEYS.profile, copy) || !strictWrite(DEMO_KEYS.active, true)) {
    removeDemoKeys();
    demoProfileStore.set(null);
    isDemoActiveStore.set(false);
    demoErrorStore.set(DEMO_WRITE_ERROR_KEY);
    return { ok: false, errorKey: DEMO_WRITE_ERROR_KEY };
  }
  demoProfileStore.set(copy);
  isDemoActiveStore.set(true);
  demoErrorStore.set(null);
  return { ok: true };
}

/** Save the demo swap choices, reporting a failure instead of ignoring it. */
export function saveDemoSwaps(choices: SwapChoices): DemoResult {
  if (!strictWrite(DEMO_KEYS.swaps, choices)) {
    demoErrorStore.set(DEMO_WRITE_ERROR_KEY);
    return { ok: false, errorKey: DEMO_WRITE_ERROR_KEY };
  }
  demoSwapsStore.set(choices);
  demoErrorStore.set(null);
  return { ok: true };
}

/** Discard the Demo_Slot. Personal storage is not touched. */
export function exitDemo(): void {
  isDemoActiveStore.set(false);
  clearDemoData();
  writeJson(DEMO_KEYS.active, null);
  demoErrorStore.set(null);
}
