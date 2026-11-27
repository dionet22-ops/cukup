import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { driversNet, offsetDrivers, sortedDrivers, topDrivers, type DriverLike } from "./driverSelection";
import { rawInt, rupiahFromApi } from "./money";

const driversArb = fc
  .uniqueArray(fc.tuple(fc.string({ minLength: 1, maxLength: 8 }), fc.integer({ min: -5_000_000, max: 5_000_000 })), {
    selector: ([id]) => id,
    maxLength: 20,
  })
  .map((rows): DriverLike[] => rows.map(([id, v]) => ({ commodity_id: id, impact: rupiahFromApi(v) })));

const abs = (d: DriverLike) => Math.abs(rawInt(d.impact));

// Feature: polish-v2, Property 11: Top-2 drivers are the two largest by absolute magnitude
describe("Property 11: top drivers are the largest by absolute magnitude", () => {
  it("top 2 are the two largest by |impact|; none left out is larger", () => {
    // **Validates: Requirements 6.4**
    fc.assert(
      fc.property(driversArb, (drivers) => {
        const before = drivers.map((d) => d.commodity_id);
        const top = topDrivers(drivers, 2);
        expect(top.length).toBe(Math.min(2, drivers.length));
        const picked = new Set(top.map((d) => d.commodity_id));
        const minPicked = Math.min(...top.map(abs));
        for (const d of drivers) if (!picked.has(d.commodity_id)) expect(abs(d)).toBeLessThanOrEqual(minPicked);
        for (let i = 1; i < top.length; i++) expect(abs(top[i - 1]!)).toBeGreaterThanOrEqual(abs(top[i]!));
        expect(drivers.map((d) => d.commodity_id)).toEqual(before); // input not mutated
      }),
      { numRuns: 100 },
    );
  });

  it("full list is a permutation whose net equals the sum, and offsets have the opposite sign", () => {
    // **Validates: Requirements 6.4, 6.5, 6.6**
    fc.assert(
      fc.property(driversArb, (drivers) => {
        const all = sortedDrivers(drivers);
        expect(all.map((d) => d.commodity_id).sort()).toEqual(drivers.map((d) => d.commodity_id).sort());
        const net = driversNet(all);
        expect(rawInt(net)).toBe(drivers.reduce((s, d) => s + rawInt(d.impact), 0));
        expect(rawInt(driversNet(drivers))).toBe(rawInt(net));
        const off = offsetDrivers(drivers, net);
        if (off) {
          const n = rawInt(net);
          expect(n).not.toBe(0);
          for (const d of off.drivers) expect(Math.sign(rawInt(d.impact))).toBe(-Math.sign(n));
          expect(rawInt(off.amount)).toBe(Math.abs(off.drivers.reduce((s, d) => s + rawInt(d.impact), 0)));
        }
      }),
      { numRuns: 100 },
    );
  });
});
