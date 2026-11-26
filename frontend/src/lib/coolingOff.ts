/** Days left in the 7-day Tunda Dulu cooling-off window (bento-ui Requirement 15). */

export const COOLING_OFF_DAYS = 7;
const DAY_MS = 86_400_000;

export function daysLeft(createdAt: string, now: number): number {
  const created = Date.parse(createdAt);
  if (Number.isNaN(created)) return 0;
  return Math.max(0, COOLING_OFF_DAYS - Math.floor((now - created) / DAY_MS));
}
