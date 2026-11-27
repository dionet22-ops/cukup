/**
 * Active-slot hooks (polish-v2 Requirement 11.3, 11.5). Every screen reads and writes household
 * state through these, so while the Demo_Slot is active no Personal_Profile value is read or shown,
 * and no demo value is written to a personal key.
 */

import { demoProfileStore, demoSwapsStore, demoWishlistStore, isDemoActiveStore, useIsDemoActive } from "./demoSlot";
import { type Profile, profileStore, useProfile } from "./profile";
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

/** Price overrides (rupiah per reference unit) of the active slot; they live on the active profile. */
export function useActiveOverrides(): Record<string, number> {
  return useActiveProfile()?.overrides ?? {};
}

/** Replace the active slot's overrides. Never touches the other slot. */
export function updateActiveOverrides(fn: (overrides: Record<string, number>) => Record<string, number>): void {
  activeProfileStore().update((p) => (p ? { ...p, overrides: fn(p.overrides) } : p));
}
