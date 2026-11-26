/**
 * Bar geometry for the Rencana progress bar (bento-ui Requirement 9.1).
 * Lives in src/lib because only lib may unwrap money values. Output is layout only (whole percent
 * of the wider of total and envelope); no rupiah figure is derived or displayed from it.
 */

import { type Rupiah, rawInt } from "./money";

export interface EnvelopeBar {
  /** Filled width, 0..100. */
  fill: number;
  /** Envelope marker position, 0..100. */
  marker: number;
  /** True when the total is above the envelope. */
  over: boolean;
}

export function envelopeBar(total: Rupiah, budget: Rupiah): EnvelopeBar {
  const t = rawInt(total);
  const b = rawInt(budget);
  const scale = Math.max(t, b);
  if (scale <= 0) return { fill: 0, marker: 0, over: false };
  return {
    fill: Math.floor((Math.max(t, 0) * 100) / scale),
    marker: Math.floor((Math.max(b, 0) * 100) / scale),
    over: t > b,
  };
}
