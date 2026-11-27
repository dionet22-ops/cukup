/** Days left in the 7-day Tunda Dulu cooling-off window (bento-ui Requirement 15). */

export const COOLING_OFF_DAYS = 7;
const DAY_MS = 86_400_000;

/** End date of the wait ("YYYY-MM-DD", device calendar): creation date plus 7 days. "" if createdAt is invalid. */
export function waitEndDate(createdAt: string): string {
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return "";
  const end = new Date(created.getFullYear(), created.getMonth(), created.getDate() + COOLING_OFF_DAYS);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`;
}

export function daysLeft(createdAt: string, now: number): number {
  const created = Date.parse(createdAt);
  if (Number.isNaN(created)) return 0;
  return Math.max(0, COOLING_OFF_DAYS - Math.floor((now - created) / DAY_MS));
}
