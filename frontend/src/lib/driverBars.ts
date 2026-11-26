/**
 * Layout ratios for the Detail hidangan driver bars (bento-ui Requirement 11).
 * Plain integer percent (1 to 100) of the largest absolute contribution. Layout only;
 * no rupiah figure is derived or displayed from it.
 */

export function barWidths(contributions: number[]): number[] {
  let max = 0;
  for (const c of contributions) max = Math.max(max, Math.abs(c));
  if (max === 0) return contributions.map(() => 0);
  return contributions.map((c) => Math.max(1, Math.floor((Math.abs(c) * 100) / max)));
}
