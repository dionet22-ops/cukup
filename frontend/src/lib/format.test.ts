import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { formatBps, formatBpsWhole, formatHours, formatRupiah, groupDigits, MINUS } from "./format";
import { parseAmount, parseCount } from "./input";
import { bpsFromApi, direction, hoursFromApi, MoneyParseError, rupiahFromApi } from "./money";

const r = rupiahFromApi;
const b = bpsFromApi;

describe("formatRupiah", () => {
  it.each([
    [0, "Rp 0"],
    [999, "Rp 999"],
    [1000, "Rp 1.000"],
    [14821, "Rp 14.821"],
    [1391358, "Rp 1.391.358"],
    [3000000, "Rp 3.000.000"],
  ])("%i -> %s", (value, text) => {
    expect(formatRupiah(r(value))).toBe(text);
  });

  it("handles signs", () => {
    expect(formatRupiah(r(-82))).toBe(`${MINUS}Rp 82`);
    expect(formatRupiah(r(850), "signed")).toBe("+Rp 850");
    expect(formatRupiah(r(-82), "signed")).toBe(`${MINUS}Rp 82`);
    expect(formatRupiah(r(0), "signed")).toBe("Rp 0");
    expect(formatRupiah(r(-91358), "magnitude")).toBe("Rp 91.358");
  });
});

describe("formatBps (mirrors backend explain/numfmt.py)", () => {
  it.each([
    [608, "6,08%", "6.08%"],
    [193, "1,93%", "1.93%"],
    [17, "0,17%", "0.17%"],
    [3750, "37,5%", "37.5%"],
    [2500, "25%", "25%"],
    [1, "0,01%", "0.01%"],
    [1757, "17,57%", "17.57%"],
    [0, "0%", "0%"],
  ])("%i -> %s / %s", (value, id, en) => {
    expect(formatBps(b(value), "id")).toBe(id);
    expect(formatBps(b(value), "en")).toBe(en);
  });

  it("handles signs", () => {
    expect(formatBps(b(-33), "id")).toBe(`${MINUS}0,33%`);
    expect(formatBps(b(-33), "id", "magnitude")).toBe("0,33%");
    expect(formatBps(b(608), "en", "signed")).toBe("+6.08%");
  });
});

describe("hours and grouping", () => {
  it("formats engine hours", () => {
    expect(formatHours(hoursFromApi(30))).toBe("30");
    expect(formatHours(hoursFromApi(1250))).toBe("1.250");
  });
  it("groups typed digits", () => {
    expect(groupDigits(1300000)).toBe("1.300.000");
  });
});

describe("opaque money constructors", () => {
  it.each([1.5, "100", null, undefined, Number.MAX_SAFE_INTEGER + 1, Number.NaN])("rejects %s", (value) => {
    expect(() => rupiahFromApi(value)).toThrow(MoneyParseError);
  });
  it("gives a direction without arithmetic", () => {
    expect(direction(r(850))).toBe("up");
    expect(direction(r(-82))).toBe("down");
    expect(direction(r(0))).toBe("flat");
  });
});

describe("typed input parsing", () => {
  it.each([
    ["3000000", 3000000],
    ["3.000.000", 3000000],
    ["Rp 1.300.000", 1300000],
    [" 42 ", 42],
  ])("parseAmount(%s)", (text, value) => {
    expect(parseAmount(text)).toBe(value);
  });
  it.each(["", "abc", "1,5", "-5", "12a"])("parseAmount rejects %s", (text) => {
    expect(parseAmount(text)).toBeNull();
  });
  it("parseCount", () => {
    expect(parseCount("173")).toBe(173);
    expect(parseCount("17.3")).toBeNull();
  });
});

// Feature: bento-ui, Property 7: Whole-percent display rounds half-up on the magnitude
// **Validates: Requirements 5.7, 18.1**
describe("formatBpsWhole (Property 7)", () => {
  it("rounds half-up on the magnitude and mirrors only in sign", () => {
    fc.assert(
      fc.property(fc.integer({ min: -1_000_000, max: 1_000_000 }), (bps) => {
        const abs = Math.abs(bps);
        const body = abs === 0 ? "0%" : abs < 50 ? "<1%" : `${Math.floor((abs + 50) / 100)}%`;
        const expected = bps < 0 ? `${MINUS}${body}` : body;
        expect(formatBpsWhole(b(bps))).toBe(expected);
        // bps and -bps differ only in the sign.
        expect(formatBpsWhole(b(bps), "magnitude")).toBe(body);
        expect(formatBpsWhole(b(-bps), "magnitude")).toBe(body);
      }),
      { numRuns: 100 },
    );
  });

  it("hits the rounding boundaries", () => {
    expect(formatBpsWhole(b(49))).toBe("<1%");
    expect(formatBpsWhole(b(50))).toBe("1%");
    expect(formatBpsWhole(b(149))).toBe("1%");
    expect(formatBpsWhole(b(150))).toBe("2%");
    expect(formatBpsWhole(b(-150))).toBe(`${MINUS}2%`);
    expect(formatBpsWhole(b(0))).toBe("0%");
  });
});

/** Parse formatBps output back to bps using the locale decimal separator (integer math only). */
function parseBps(text: string, lang: "id" | "en"): number {
  const negative = text.startsWith(MINUS);
  const body = (negative ? text.slice(MINUS.length) : text).replace(/^\+/, "").replace(/%$/, "");
  const sep = lang === "id" ? "," : ".";
  const [whole, frac = ""] = body.split(sep);
  const value = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return negative ? -value : value;
}

// Feature: bento-ui, Property 9: Exact bps formatting round-trips
// **Validates: Requirements 5.8**
describe("formatBps round trip (Property 9)", () => {
  it.each(["id", "en"] as const)("parsing the plain output returns the same bps (%s)", (lang) => {
    fc.assert(
      fc.property(fc.integer({ min: -1_000_000, max: 1_000_000 }), (bps) => {
        expect(parseBps(formatBps(b(bps), lang, "plain"), lang)).toBe(bps);
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: bento-ui, Property 10: Rupiah formatting round-trips
// **Validates: Requirements 17.1**
describe("formatRupiah round trip (Property 10)", () => {
  it("digits of the magnitude output join to |n|, with only thousands separators", () => {
    fc.assert(
      fc.property(fc.integer({ min: -Number.MAX_SAFE_INTEGER, max: Number.MAX_SAFE_INTEGER }), (n) => {
        const text = formatRupiah(r(n), "magnitude");
        // "Rp " then digit groups; the only separator is a period between groups of three.
        expect(text).toMatch(/^Rp \d{1,3}(\.\d{3})*$/);
        expect(text).not.toContain(",");
        const digits = text.replace(/^Rp /, "").replace(/\./g, "");
        expect(digits).toBe(String(Math.abs(n)));
        // The plain mode only adds the minus sign for negatives.
        const plain = formatRupiah(r(n), "plain");
        expect(plain).toBe(n < 0 ? `${MINUS}${text}` : text);
      }),
      { numRuns: 100 },
    );
  });
});
