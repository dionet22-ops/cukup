/**
 * Demo_Slot: a second storage namespace (`cukup.demo.*`) for the fictional demo household
 * (polish-v2 Requirement 11). Demo values are never written to the personal keys
 * (`cukup.profile.v1`, `cukup.swaps.v1`, `cukup.wishlist.v1`, `cukup.overrides.v1`).
 */

import { z } from "zod";

import { writeJson } from "../lib/storage";
import type { DemoHousehold } from "../lib/schemas";
import {
  DEMO_SAMPLE_ITEMS,
  DEMO_BARANGKU_KEY,
  DEMO_LISTINGS_KEY,
  demoBarangkuStore,
  demoListingsStore,
} from "../microapps/barangku/model";
import { deletePhotos } from "../microapps/barangku/photos";
import { DEMO_KITCHEN_BUDGET_KEY, demoKitchenBudgetStore, type KitchenBudget } from "./kitchenBudget";
import { profileSchema, type Profile } from "./profile";
import {
  DEMO_NEEDS_CHECKS_KEY,
  DEMO_NEEDS_CONFIRM_KEY,
  demoNeedsChecksStore,
  demoNeedsConfirmStore,
} from "./needsChecks";
import { DEMO_OWNED_KEY, demoOwnedStore } from "./owned";
import { DEMO_PURCHASES_KEY, demoPurchasesStore } from "./purchases";
import {
  DEMO_SCHEDULE_KEY,
  EMPTY_SCHEDULE,
  demoScheduleStore,
  type ScheduleSlot,
  type ScheduleState,
} from "./schedule";
import { createStore } from "./store";
import { swapsSchema, type SwapChoices } from "./swaps";
import { parseWishlist, type WishItem } from "./wishlist";

export const DEMO_KEYS = {
  active: "cukup.demo.active.v1",
  profile: "cukup.demo.profile.v1",
  swaps: "cukup.demo.swaps.v1",
  wishlist: "cukup.demo.wishlist.v1",
  overrides: "cukup.demo.overrides.v1",
  schedule: DEMO_SCHEDULE_KEY,
  kitchenBudget: DEMO_KITCHEN_BUDGET_KEY,
  purchases: DEMO_PURCHASES_KEY,
  owned: DEMO_OWNED_KEY,
  needsChecks: DEMO_NEEDS_CHECKS_KEY,
  needsConfirm: DEMO_NEEDS_CONFIRM_KEY,
  barangku: DEMO_BARANGKU_KEY,
  listings: DEMO_LISTINGS_KEY,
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
  validate: parseWishlist,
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
  // Demo photos live in IndexedDB; remove them best effort. Personal photos are never listed here.
  const demoPhotoIds = demoListingsStore.get().flatMap((l) => (l.photoId ? [l.photoId] : []));
  if (demoPhotoIds.length > 0) void deletePhotos(demoPhotoIds);
  demoBarangkuStore.set([]);
  demoListingsStore.set([]);
  writeJson(DEMO_KEYS.barangku, null);
  writeJson(DEMO_KEYS.listings, null);
  demoProfileStore.set(null);
  demoSwapsStore.set(EMPTY_SWAPS);
  demoWishlistStore.set([]);
  demoOverridesStore.set({});
  demoScheduleStore.set(EMPTY_SCHEDULE);
  demoKitchenBudgetStore.set(null);
  demoPurchasesStore.set([]);
  demoOwnedStore.set([]);
  demoNeedsChecksStore.set({});
  demoNeedsConfirmStore.set(null);
  // Remove the keys instead of leaving empty values behind.
  writeJson(DEMO_KEYS.swaps, null);
  writeJson(DEMO_KEYS.wishlist, null);
  writeJson(DEMO_KEYS.overrides, null);
  writeJson(DEMO_KEYS.schedule, null);
  writeJson(DEMO_KEYS.kitchenBudget, null);
  writeJson(DEMO_KEYS.purchases, null);
  writeJson(DEMO_KEYS.owned, null);
  writeJson(DEMO_KEYS.needsChecks, null);
  writeJson(DEMO_KEYS.needsConfirm, null);
}

/** i18n key of the message to show when a Demo_Slot write fails (Requirement 11.10). */
export const DEMO_WRITE_ERROR_KEY = "demoError.write";

/** Fictional demo Saved_Schedule and Kitchen_Budget (no purchases) loaded together with the demo profile. */
export interface DemoExtras {
  schedule?: ScheduleSlot[];
  kitchenBudget?: KitchenBudget;
}

/** The demo extras carried by the demo household document (camelCase, store shape). */
export function demoExtrasFromHousehold(demo: DemoHousehold): DemoExtras {
  return {
    ...(demo.demo_schedule
      ? {
          schedule: demo.demo_schedule.map((s) => ({
            date: s.date,
            meal: s.meal,
            recipeId: s.recipe_id,
            portions: s.portions,
          })),
        }
      : {}),
    ...(demo.demo_kitchen_budget
      ? { kitchenBudget: { periodStart: demo.demo_kitchen_budget.period_start, amountRp: demo.demo_kitchen_budget.amount_rp } }
      : {}),
  };
}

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
export function enterDemo(demoProfile: Profile, extras: DemoExtras = {}): DemoResult {
  const copy = { ...demoProfile, overrides: { ...demoProfile.overrides } };
  const scheduleState: ScheduleState | null = extras.schedule
    ? { saved: extras.schedule.map((s) => ({ ...s })), draft: null, savedAt: null }
    : null;
  // Fictional "Contoh" items so the demo does not start empty. Demo key only, never the personal store.
  const sampleItems = DEMO_SAMPLE_ITEMS.map((i) => ({ ...i }));
  clearDemoData();
  if (
    !strictWrite(DEMO_KEYS.profile, copy) ||
    (scheduleState !== null && !strictWrite(DEMO_KEYS.schedule, scheduleState)) ||
    (extras.kitchenBudget && !strictWrite(DEMO_KEYS.kitchenBudget, extras.kitchenBudget)) ||
    !strictWrite(DEMO_KEYS.barangku, sampleItems) ||
    !strictWrite(DEMO_KEYS.active, true)
  ) {
    removeDemoKeys();
    demoBarangkuStore.set([]);
    demoProfileStore.set(null);
    demoScheduleStore.set(EMPTY_SCHEDULE);
    demoKitchenBudgetStore.set(null);
    isDemoActiveStore.set(false);
    demoErrorStore.set(DEMO_WRITE_ERROR_KEY);
    return { ok: false, errorKey: DEMO_WRITE_ERROR_KEY };
  }
  if (scheduleState !== null) demoScheduleStore.set(scheduleState);
  if (extras.kitchenBudget) demoKitchenBudgetStore.set({ ...extras.kitchenBudget });
  demoBarangkuStore.set(sampleItems);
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
