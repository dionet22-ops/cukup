// Feature: superapp-v1, Property 14: Module registry integrity
// **Validates: Requirements 2.1, 2.3, 2.5, 2.6, 2.9**
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import appSource from "../App.tsx?raw";
import { groupModules, MODULES, opensSheet } from "./modules";

const EXPECTED_ORDER = ["dapur", "belanja", "stok", "barangku", "jual", "uang", "tagihan", "tunda"];
const BELANJA_ROUTE = "/app/belanja";

/**
 * Routes declared under `/app` in App.tsx, read from the source so the test follows the router.
 * Dynamic params (`:id`) and the `*` fallback are not module routes and are skipped.
 */
function appRoutes(): Set<string> {
  const paths = new Set<string>();
  for (const m of appSource.matchAll(/<Route\s+path="([^"]+)"/g)) {
    const p = m[1];
    if (p === undefined) throw new Error("Route match is missing its path capture");
    if (p === "/" || p === "/app" || p === "*" || p.includes(":")) continue;
    paths.add(`/app/${p}`);
  }
  return paths;
}

/**
 * Known-pending routes: the registry already points at them, but the router gains them in a later
 * task. Remove an entry once App.tsx declares it; the last test below
 * fails if an entry becomes stale, so this list can only shrink. Empty since task 1.7.
 */
const PENDING_ROUTES: readonly string[] = [];

describe("Property 14: Module registry integrity", () => {
  it("has eight modules in the specified order with unique ids", () => {
    expect(MODULES.map((m) => m.id)).toEqual(EXPECTED_ORDER);
    expect(new Set(MODULES.map((m) => m.id)).size).toBe(MODULES.length);
  });

  it("groups available modules first and soon modules second, keeping registry order inside each group", () => {
    const { available, soon } = groupModules(MODULES);
    expect(available.map((m) => m.id)).toEqual(["dapur", "barangku", "jual", "uang", "tunda"]);
    expect(soon.map((m) => m.id)).toEqual(["belanja", "stok", "tagihan"]);
    fc.assert(
      fc.property(fc.shuffledSubarray([...MODULES]), (subset) => {
        const g = groupModules(subset);
        const order = (ids: string[]) => subset.map((m) => m.id).filter((id) => ids.includes(id));
        return (
          g.available.every((m) => m.status === "available") &&
          g.soon.every((m) => m.status === "soon") &&
          g.available.length + g.soon.length === subset.length &&
          g.available.map((m) => m.id).join() === order(g.available.map((m) => m.id)).join() &&
          g.soon.map((m) => m.id).join() === order(g.soon.map((m) => m.id)).join()
        );
      }),
      { numRuns: 100 },
    );
  });

  it("every soon module has a Soon_Sheet key or is the Belanja route", () => {
    fc.assert(
      fc.property(fc.constantFrom(...MODULES), (m) => {
        if (m.status !== "soon") return true;
        return m.soonKey !== undefined || m.route === BELANJA_ROUTE;
      }),
      { numRuns: 100 },
    );
  });

  it("opensSheet is true exactly for soon modules that have a sheet key", () => {
    fc.assert(
      fc.property(fc.constantFrom(...MODULES), (m) => {
        return opensSheet(m) === (m.status === "soon" && m.soonKey !== undefined);
      }),
      { numRuns: 100 },
    );
  });

  it("every available module route resolves in the app routes (or is known-pending)", () => {
    const routes = appRoutes();
    fc.assert(
      fc.property(fc.constantFrom(...MODULES.filter((m) => m.status === "available")), (m) => {
        expect(m.route.startsWith("/app/")).toBe(true);
        return routes.has(m.route) || PENDING_ROUTES.includes(m.route);
      }),
      { numRuns: 100 },
    );
  });

  it("pending list has no stale entries", () => {
    const routes = appRoutes();
    for (const p of PENDING_ROUTES) expect(routes.has(p)).toBe(false);
  });
});
