/**
 * Pure driver selection for the Bulan ini impact card (polish-v2 task 6.7, Requirement 6.4).
 * It only orders and adds integers the engine already returned. It never derives a new price.
 * Impacts stay branded `Rupiah` values; unwrapping happens here, inside src/lib.
 */

import { rawInt, rupiahFromApi, type Rupiah } from "./money";

export interface DriverLike {
  commodity_id: string;
  /** Signed rupiah impact on the menu cost, from the engine. */
  impact: Rupiah;
}

/** Ordering: larger absolute impact first; ties break on commodity_id so the result is deterministic. */
function byMagnitude(a: DriverLike, b: DriverLike): number {
  const d = Math.abs(rawInt(b.impact)) - Math.abs(rawInt(a.impact));
  if (d !== 0) return d;
  return a.commodity_id < b.commodity_id ? -1 : a.commodity_id > b.commodity_id ? 1 : 0;
}

/** The `n` drivers with the largest absolute impact. Does not mutate the input. */
export function topDrivers<T extends DriverLike>(drivers: readonly T[], n: number): T[] {
  if (n <= 0) return [];
  return [...drivers].sort(byMagnitude).slice(0, n);
}

/** All drivers, largest absolute impact first (the expandable full list). */
export function sortedDrivers<T extends DriverLike>(drivers: readonly T[]): T[] {
  return [...drivers].sort(byMagnitude);
}

/** Sum of every driver impact. Equals the engine net delta when the list is complete. */
export function driversNet(drivers: readonly DriverLike[]): Rupiah {
  return rupiahFromApi(drivers.reduce((sum, d) => sum + rawInt(d.impact), 0));
}

/**
 * Offsetting drivers: those whose sign is opposite to the net delta. Returns null when there are
 * none, so the offset sentence is shown only when the engine reports them. `amount` is the
 * magnitude of their combined impact.
 */
export function offsetDrivers<T extends DriverLike>(
  drivers: readonly T[],
  net: Rupiah,
): { drivers: T[]; amount: Rupiah } | null {
  const n = rawInt(net);
  if (n === 0) return null;
  const opposite = drivers.filter((d) => (n > 0 ? rawInt(d.impact) < 0 : rawInt(d.impact) > 0));
  if (opposite.length === 0) return null;
  return { drivers: opposite, amount: rupiahFromApi(Math.abs(rawInt(driversNet(opposite)))) };
}
