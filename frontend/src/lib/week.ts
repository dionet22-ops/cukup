/**
 * Calendar helpers on ISO date strings ("YYYY-MM-DD"), superapp-v1 Requirements 7.1, 7.4.
 *
 * Pure integer arithmetic on a proleptic Gregorian day count. No `Date` object is used, so the
 * result never depends on the device time zone or on daylight saving time.
 */

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Days since 1970-01-01 (a Thursday) for a civil date. */
function daysFromCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = month > 2 ? month - 3 : month + 9;
  const doy = Math.floor((153 * mp + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

function civilFromDays(days: number): [number, number, number] {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return [year, month, day];
}

const pad = (n: number, width: number): string => String(n).padStart(width, "0");

function format(days: number): string {
  const [y, m, d] = civilFromDays(days);
  return `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`;
}

function parse(iso: string): number | null {
  const match = ISO.exec(iso);
  if (!match) return null;
  const days = daysFromCivil(Number(match[1]), Number(match[2]), Number(match[3]));
  // Round trip rejects impossible dates such as 2026-02-30 or 2026-13-01.
  return format(days) === iso ? days : null;
}

/** True for a real calendar date written as YYYY-MM-DD. */
export const isIsoDate = (value: unknown): value is string => typeof value === "string" && parse(value) !== null;

function need(iso: string): number {
  const days = parse(iso);
  if (days === null) throw new RangeError(`not an ISO date: ${iso}`);
  return days;
}

/** `iso` moved by a whole number of days (negative allowed). */
export const addDays = (iso: string, days: number): string => format(need(iso) + days);

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export const daysBetween = (from: string, to: string): number => need(to) - need(from);

/** Weekday with Monday = 0 and Sunday = 6. */
export const weekdayIndex = (iso: string): number => (((need(iso) + 3) % 7) + 7) % 7;

/** Monday of the week that contains `iso`. */
export const weekStartOf = (iso: string): string => addDays(iso, -weekdayIndex(iso));

/** The seven dates of the week containing `iso`, Monday to Sunday. */
export function weekOf(iso: string): string[] {
  const start = weekStartOf(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** The same weekday `weeks` weeks later (negative for earlier); keeps the weekday. */
export const shiftWeek = (iso: string, weeks: number): string => addDays(iso, weeks * 7);
