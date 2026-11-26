import { describe, expect, it } from "vitest";

import { formatBpsWhole, MINUS } from "./format";
import { parseDigits } from "./input";
import { bpsFromApi } from "./money";

const b = bpsFromApi;

describe("formatBpsWhole", () => {
  it.each([
    [0, "0%"],
    [1, "+<1%"],
    [49, "+<1%"],
    [50, "+1%"],
    [149, "+1%"],
    [150, "+2%"],
    [3800, "+38%"],
    [-49, `${MINUS}<1%`],
    [-50, `${MINUS}1%`],
    [-408, `${MINUS}4%`],
  ])("signed %i", (v, text) => {
    expect(formatBpsWhole(b(v), "signed")).toBe(v === 0 ? "0%" : text);
  });

  it("plain and magnitude modes", () => {
    expect(formatBpsWhole(b(3800))).toBe("38%");
    expect(formatBpsWhole(b(-3800), "magnitude")).toBe("38%");
  });
});

describe("parseDigits", () => {
  it("accepts digit-only safe integers", () => {
    expect(parseDigits("0")).toBe(0);
    expect(parseDigits("46000")).toBe(46000);
  });

  it.each(["", " 1", "1 ", "1.000", "1,5", "-1", "+1", "1e3", "Rp1", "١٢", "99999999999999999999"])(
    "rejects %j",
    (s) => {
      expect(parseDigits(s)).toBeNull();
    },
  );
});
