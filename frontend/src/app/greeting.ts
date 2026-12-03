/** Greeting bands (superapp-v1 Requirement 1.5): 4-10 pagi, 11-14 siang, 15-17 sore, 18-3 malam. */

export type GreetingBand = "pagi" | "siang" | "sore" | "malam";

/** Pure. `hour` is a whole hour 0..23 from the injected Clock. */
export function greeting(hour: number): GreetingBand {
  if (hour >= 4 && hour <= 10) return "pagi";
  if (hour >= 11 && hour <= 14) return "siang";
  if (hour >= 15 && hour <= 17) return "sore";
  return "malam";
}
