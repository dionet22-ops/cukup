/**
 * Opaque money types (dapur-app Requirement 2.1).
 *
 * Every rupiah amount, basis-point change, minute count and hour count shown in the app is an
 * integer computed by the backend engine. These types wrap those integers so that TypeScript
 * rejects arithmetic on them (`a + b`, `a * 2`, `Math.max(a)` do not compile). Only
 * `lib/format.ts` (and `lib/api.ts`, to send a value back) read the integer, via `rawInt`.
 */

declare const brand: unique symbol;

interface Opaque<K extends string> {
  readonly [brand]: K;
  readonly _v: number;
}

/** Signed integer rupiah from the engine. */
export type Rupiah = Opaque<"rupiah">;
/** Signed integer basis points from the engine (608 = 6,08%). */
export type Bps = Opaque<"bps">;
/** Integer minutes from the engine (hours of work). */
export type Minutes = Opaque<"minutes">;
/** Integer whole hours from the engine (hours of work, rounded by the engine). */
export type Hours = Opaque<"hours">;

export type EngineInt = Rupiah | Bps | Minutes | Hours;

export class MoneyParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MoneyParseError";
  }
}

function wrap<T extends EngineInt>(kind: string, value: unknown): T {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    throw new MoneyParseError(`${kind} must be a safe integer, got ${String(value)}`);
  }
  return Object.freeze({ _v: value }) as unknown as T;
}

export const rupiahFromApi = (value: unknown): Rupiah => wrap<Rupiah>("rupiah", value);
export const bpsFromApi = (value: unknown): Bps => wrap<Bps>("bps", value);
export const minutesFromApi = (value: unknown): Minutes => wrap<Minutes>("minutes", value);
export const hoursFromApi = (value: unknown): Hours => wrap<Hours>("hours", value);

/** Unwrap the integer. Restricted by ESLint to src/lib. */
export function rawInt(value: EngineInt): number {
  return value._v;
}

export type Direction = "up" | "down" | "flat";

/** Direction of a signed engine value (a comparison with zero, not arithmetic). */
export function direction(value: EngineInt): Direction {
  if (value._v > 0) return "up";
  if (value._v < 0) return "down";
  return "flat";
}
