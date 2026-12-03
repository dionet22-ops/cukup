/**
 * Pure display helpers for money cards (polish-v2 C01, Requirement 2.6).
 * No money is computed here; the input is an engine-provided signed integer.
 */

export interface ShortfallDisplay {
  /** Absolute amount in rupiah; never negative, so the rendered text has no minus sign. */
  amount: number;
  /** True when the engine balance is negative (an amount is missing). */
  isShortfall: boolean;
}

export function shortfallDisplay(remaining: number): ShortfallDisplay {
  return { amount: Math.abs(remaining), isShortfall: remaining < 0 };
}
