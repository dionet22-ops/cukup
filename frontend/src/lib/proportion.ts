/**
 * Layout ratios for proportion bars (buku-resep batch B). Presentation only: the inputs are Engine
 * integers, the outputs are whole percents used as CSS widths. No rupiah figure is derived or
 * displayed from them. Lives in src/lib because only lib may unwrap money values.
 */

import { barWidths } from "./driverBars";
import { type Rupiah, rawInt, rupiahFromApi } from "./money";

/** Width (1 to 100) of each impact relative to the largest absolute impact. */
export function impactWidths(impacts: readonly Rupiah[]): number[] {
  return barWidths(impacts.map(rawInt));
}

/**
 * Whole-percent width of each part of `whole`, rounded down so the widths never add up to more
 * than 100. A part below zero counts as zero. When `whole` is not positive every width is 0.
 */
export function segmentWidths(parts: readonly Rupiah[], whole: Rupiah): number[] {
  const total = rawInt(whole);
  if (total <= 0) return parts.map(() => 0);
  return parts.map((p) => Math.min(100, Math.floor((Math.max(rawInt(p), 0) * 100) / total)));
}

/**
 * The whole a household bar is measured against: every recorded part plus what is left. When the
 * plan is over (nothing left) the whole is the sum of the parts. Returns the integer as `Rupiah`
 * so the caller never touches the raw number.
 */
export function barWhole(parts: readonly Rupiah[], remaining: Rupiah): Rupiah {
  const sum = parts.reduce((n, p) => n + Math.max(rawInt(p), 0), 0);
  return rupiahFromApi(sum + Math.max(rawInt(remaining), 0));
}
