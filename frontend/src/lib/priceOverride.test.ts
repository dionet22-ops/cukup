import { describe, expect, it } from "vitest";

import { validateOverride } from "./priceOverride";

describe("validateOverride", () => {
  it("accepts g, ml, pcs with a positive whole rupiah price", () => {
    for (const unit of ["g", "ml", "pcs"]) {
      expect(validateOverride(unit, "28000")).toEqual({ ok: true, unit, price: 28000 });
    }
  });

  it("flags a missing unit on the unit field", () => {
    for (const unit of ["", null, undefined]) {
      expect(validateOverride(unit, "28000")).toEqual({ ok: false, errors: { unit: "unitMissing" } });
    }
  });

  it("flags a unit outside g, ml, pcs", () => {
    expect(validateOverride("kg", "28000")).toEqual({ ok: false, errors: { unit: "unitInvalid" } });
  });

  it("flags zero, decimals, separators, negatives, letters and empty prices on the price field", () => {
    for (const bad of ["0", "00", "28.5", "28.000", "28,000", "-5", "abc", "", " 5", "9".repeat(20)]) {
      expect(validateOverride("g", bad)).toEqual({ ok: false, errors: { price: "priceInvalid" } });
    }
  });

  it("reports both fields when both are invalid", () => {
    expect(validateOverride("", "0")).toEqual({
      ok: false,
      errors: { unit: "unitMissing", price: "priceInvalid" },
    });
  });
});
