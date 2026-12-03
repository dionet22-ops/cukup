/**
 * Parsing of amounts the user types (not engine output). Accepts "3000000", "3.000.000",
 * "Rp 3.000.000". Returns a safe non-negative integer or null. No arithmetic on money.
 */

export function parseAmount(text: string): number | null {
  const digits = text.replace(/[\s.]/g, "").replace(/^rp/i, "");
  if (!/^\d+$/.test(digits)) return null;
  const value = Number(digits);
  return Number.isSafeInteger(value) ? value : null;
}

/** Parse a small whole number (counts, hours). */
export function parseCount(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) ? value : null;
}

/** Strict digit-only parser for price overrides: /^\d+$/ and a safe integer, else null. */
export function parseDigits(text: string): number | null {
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : null;
}
