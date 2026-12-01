/**
 * Active-slot hooks (polish-v2 Requirement 11.3, 11.5). Every screen reads and writes household
 * state through these, so while the Demo_Slot is active no Personal_Profile value is read or shown,
 * and no demo value is written to a personal key.
 */

import {
  demoProfileStore,
  demoSwapsStore,
  demoWishlistStore,
  isDemoActiveStore,
  useIsDemoActive,
} from "./demoSlot";
import {
  type BarangkuItem,
  type Listing,
  barangkuStore,
  demoBarangkuStore,
  demoListingsStore,
  listingsStore,
} from "../microapps/barangku/model";
import { demoKitchenBudgetStore } from "./kitchenBudget";
import { demoPurchasesStore } from "./purchases";
import { demoScheduleStore } from "./schedule";
import { type KitchenBudget, kitchenBudgetStore } from "./kitchenBudget";
import {
  type NeedsChecks,
  type NeedsConfirm,
  demoNeedsChecksStore,
  demoNeedsConfirmStore,
  needsChecksStore,
  needsConfirmStore,
} from "./needsChecks";
import { type OwnedMarks, demoOwnedStore, ownedStore } from "./owned";
import { type Profile, profileStore, useProfile } from "./profile";
import { type Purchase, purchasesStore } from "./purchases";
import { type ScheduleState, scheduleStore } from "./schedule";
import type { Store } from "./store";
import { type SwapChoices, swapsStore, useSwaps } from "./swaps";
import { type WishItem, useWishlist, wishlistStore } from "./wishlist";

export type SlotId = "personal" | "demo";

export const activeSlot = (): SlotId => (isDemoActiveStore.get() ? "demo" : "personal");
export const useActiveSlot = (): SlotId => (useIsDemoActive() ? "demo" : "personal");

/** Non-hook accessors for event handlers and API defaults. */
export const activeProfileStore = (): Store<Profile | null> => (isDemoActiveStore.get() ? demoProfileStore : profileStore);
export const activeSwapsStore = (): Store<SwapChoices> => (isDemoActiveStore.get() ? demoSwapsStore : swapsStore);
export const activeWishlistStore = (): Store<WishItem[]> => (isDemoActiveStore.get() ? demoWishlistStore : wishlistStore);

export const activeScheduleStore = (): Store<ScheduleState> =>
  isDemoActiveStore.get() ? demoScheduleStore : scheduleStore;
export const activeKitchenBudgetStore = (): Store<KitchenBudget | null> =>
  isDemoActiveStore.get() ? demoKitchenBudgetStore : kitchenBudgetStore;
export const activePurchasesStore = (): Store<Purchase[]> =>
  isDemoActiveStore.get() ? demoPurchasesStore : purchasesStore;

export const activeBarangkuStore = (): Store<BarangkuItem[]> =>
  isDemoActiveStore.get() ? demoBarangkuStore : barangkuStore;
export const activeListingsStore = (): Store<Listing[]> =>
  isDemoActiveStore.get() ? demoListingsStore : listingsStore;

export function useActiveBarangku(): BarangkuItem[] {
  const demo = useIsDemoActive();
  const personal = barangkuStore.use();
  const demoValue = demoBarangkuStore.use();
  return demo ? demoValue : personal;
}

export function useActiveListings(): Listing[] {
  const demo = useIsDemoActive();
  const personal = listingsStore.use();
  const demoValue = demoListingsStore.use();
  return demo ? demoValue : personal;
}

export const activeOwnedStore = (): Store<OwnedMarks> => (isDemoActiveStore.get() ? demoOwnedStore : ownedStore);
export const activeNeedsChecksStore = (): Store<NeedsChecks> =>
  isDemoActiveStore.get() ? demoNeedsChecksStore : needsChecksStore;
export const activeNeedsConfirmStore = (): Store<NeedsConfirm | null> =>
  isDemoActiveStore.get() ? demoNeedsConfirmStore : needsConfirmStore;

export function useActiveNeedsChecks(): NeedsChecks {
  const demo = useIsDemoActive();
  const personal = needsChecksStore.use();
  const demoValue = demoNeedsChecksStore.use();
  return demo ? demoValue : personal;
}

export function useActiveNeedsConfirm(): NeedsConfirm | null {
  const demo = useIsDemoActive();
  const personal = needsConfirmStore.use();
  const demoValue = demoNeedsConfirmStore.use();
  return demo ? demoValue : personal;
}

/** Hooks: both slots are subscribed (hook order stays fixed); only the active slot's value is returned. */
export function useActiveProfile(): Profile | null {
  const demo = useIsDemoActive();
  const personal = useProfile();
  const demoValue = demoProfileStore.use();
  return demo ? demoValue : personal;
}

export function useActiveSwaps(): SwapChoices {
  const demo = useIsDemoActive();
  const personal = useSwaps();
  const demoValue = demoSwapsStore.use();
  return demo ? demoValue : personal;
}

export function useActiveWishlist(): WishItem[] {
  const demo = useIsDemoActive();
  const personal = useWishlist();
  const demoValue = demoWishlistStore.use();
  return demo ? demoValue : personal;
}

export function useActiveSchedule(): ScheduleState {
  const demo = useIsDemoActive();
  const personal = scheduleStore.use();
  const demoValue = demoScheduleStore.use();
  return demo ? demoValue : personal;
}

export function useActiveKitchenBudget(): KitchenBudget | null {
  const demo = useIsDemoActive();
  const personal = kitchenBudgetStore.use();
  const demoValue = demoKitchenBudgetStore.use();
  return demo ? demoValue : personal;
}

export function useActivePurchases(): Purchase[] {
  const demo = useIsDemoActive();
  const personal = purchasesStore.use();
  const demoValue = demoPurchasesStore.use();
  return demo ? demoValue : personal;
}

export function useActiveOwned(): OwnedMarks {
  const demo = useIsDemoActive();
  const personal = ownedStore.use();
  const demoValue = demoOwnedStore.use();
  return demo ? demoValue : personal;
}

/** Price overrides (rupiah per reference unit) of the active slot; they live on the active profile. */
export function useActiveOverrides(): Record<string, number> {
  return useActiveProfile()?.overrides ?? {};
}

/** Replace the active slot's overrides. Never touches the other slot. */
export function updateActiveOverrides(fn: (overrides: Record<string, number>) => Record<string, number>): void {
  activeProfileStore().update((p) => (p ? { ...p, overrides: fn(p.overrides) } : p));
}
