/**
 * Compile-time test (dapur-app task 10.4). `tsc --noEmit` (part of `npm run lint` and
 * `npm run build`) fails if any of these lines starts compiling, because an unused
 * `@ts-expect-error` is itself an error. Never called at runtime.
 */

import type { Bps, Rupiah } from "./money";

export function moneyTypeTests(a: Rupiah, b: Rupiah, p: Bps): void {
  // @ts-expect-error: rupiah values cannot be added
  void (a + b);
  // @ts-expect-error: rupiah values cannot be multiplied
  void (a * 2);
  // @ts-expect-error: rupiah values cannot be subtracted
  void (a - b);
  // @ts-expect-error: Math functions do not accept money types
  void Math.max(a, b);
  // @ts-expect-error: a money value is not a number
  const n: number = p;
  void n;
  // @ts-expect-error: rupiah and basis points are different types
  const r: Rupiah = p;
  void r;
}
