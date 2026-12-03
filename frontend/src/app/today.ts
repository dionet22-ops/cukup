/**
 * One "today" for the screens that depend on the date (Beranda, Dapur).
 * Demo_Slot: a fixed fictional day, the first day of the demo schedule, whatever the system date is.
 * Personal slot: the real clock.
 */

import { useActiveSlot } from "../state/activeSlot";
import { useClock } from "./clock";

/** Demo "today" (Senin, 2 November 2026). Matches the first date of `demo_schedule` in the demo household. */
export const DEMO_TODAY = "2026-11-02";

const pad2 = (n: number): string => String(n).padStart(2, "0");

/** Local calendar date of a Date as YYYY-MM-DD. */
export const isoOf = (d: Date): string => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

export function useToday(): { iso: string; demo: boolean } {
  const clock = useClock();
  const demo = useActiveSlot() === "demo";
  return { iso: demo ? DEMO_TODAY : isoOf(clock()), demo };
}
