/**
 * Validation of a local price override (polish-v2 Requirement 8.7).
 * Checks the typed text only; no money arithmetic. The saved price is never touched here.
 */

import { parseDigits } from "./input";
import type { BaseUnit } from "./schemas";

export const OVERRIDE_UNITS: readonly BaseUnit[] = ["g", "ml", "pcs"];

export type OverrideField = "unit" | "price";

export type OverrideCheck =
  | { ok: true; unit: BaseUnit; price: number }
  | { ok: false; errors: Partial<Record<OverrideField, "unitMissing" | "unitInvalid" | "priceInvalid">> };

/** `unit` is the raw chosen value ("" or undefined when missing); `priceText` is what the user typed. */
export function validateOverride(unit: string | null | undefined, priceText: string): OverrideCheck {
  const errors: Partial<Record<OverrideField, "unitMissing" | "unitInvalid" | "priceInvalid">> = {};
  if (unit === undefined || unit === null || unit === "") errors.unit = "unitMissing";
  else if (!(OVERRIDE_UNITS as readonly string[]).includes(unit)) errors.unit = "unitInvalid";

  const price = parseDigits(priceText);
  if (price === null || price <= 0) errors.price = "priceInvalid";

  if (errors.unit || errors.price || price === null) return { ok: false, errors };
  return { ok: true, unit: unit as BaseUnit, price };
}
