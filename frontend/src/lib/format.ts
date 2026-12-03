/**
 * Formatting of engine integers for display (dapur-app Requirement 2.2).
 *
 * Integer operations only, no floating point. Rupiah uses dot thousand separators in both
 * languages ("Rp 46.000"), the same rule as backend/app/explain/numfmt.py, so explanation text
 * and screen numbers look identical.
 */

import type { Bps, Hours, Minutes, Rupiah } from "./money";

export type Lang = "id" | "en";

/** Minus sign used for negative values (U+2212). */
export const MINUS = "\u2212";

function group(nonNegative: number): string {
  return String(nonNegative).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export type SignMode = "plain" | "signed" | "magnitude";

/**
 * "Rp 1.391.358".
 * - plain: negative values get a minus sign.
 * - signed: "+Rp 850" / "−Rp 82" / "Rp 0".
 * - magnitude: no sign (callers show direction with words and icons).
 */
export function formatRupiah(value: Rupiah, mode: SignMode = "plain"): string {
  const v = value._v;
  const negative = v < 0;
  const body = `Rp ${group(negative ? -v : v)}`;
  if (mode === "magnitude") return body;
  if (mode === "signed" && v > 0) return `+${body}`;
  return negative ? `${MINUS}${body}` : body;
}

/**
 * Basis points as percent: 608 -> "6,08%" (id) / "6.08%" (en); 3750 -> "37,5%"; 1 -> "0,01%".
 * Mode as in formatRupiah.
 */
export function formatBps(value: Bps, lang: Lang, mode: SignMode = "plain"): string {
  const v = value._v;
  const negative = v < 0;
  const abs = negative ? -v : v;
  const whole = (abs - (abs % 100)) / 100;
  const frac = abs % 100;
  let text = String(whole);
  if (frac !== 0) {
    const fracText = String(frac).padStart(2, "0").replace(/0$/, "");
    text += (lang === "id" ? "," : ".") + fracText;
  }
  text += "%";
  if (mode === "magnitude") return text;
  if (mode === "signed" && v > 0) return `+${text}`;
  return negative ? `${MINUS}${text}` : text;
}

/**
 * Basis points as whole percent, half-up on the magnitude: 608 -> "6%", 650 -> "7%", 3800 -> "38%".
 * Magnitude below 50 bps shows "<1%", zero shows "0%". Mode as in formatBpsWhole's sign rules:
 * plain gives a minus for negatives, signed also gives "+" for positives, magnitude gives no sign.
 */
export function formatBpsWhole(value: Bps, mode: SignMode = "plain"): string {
  const v = value._v;
  if (v === 0) return "0%";
  const negative = v < 0;
  const abs = negative ? -v : v;
  const text = abs < 50 ? "<1%" : `${(abs + 50 - ((abs + 50) % 100)) / 100}%`;
  if (mode === "magnitude") return text;
  if (mode === "signed" && !negative) return `+${text}`;
  return negative ? `${MINUS}${text}` : text;
}

/** Whole hours from the engine, grouped: 30 -> "30", 1250 -> "1.250". */
export function formatHours(value: Hours): string {
  return group(value._v < 0 ? -value._v : value._v);
}

/** Minutes from the engine, grouped. */
export function formatMinutes(value: Minutes): string {
  return group(value._v < 0 ? -value._v : value._v);
}

/** Group a non-negative integer the user typed (not engine output), e.g. "3.000.000". */
export function groupDigits(value: number): string {
  return group(value);
}
