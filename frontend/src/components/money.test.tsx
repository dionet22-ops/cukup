import { cleanup, render } from "@testing-library/react";
import fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";

import { bpsFromApi, rupiahFromApi } from "../lib/money";
import { languageStore } from "../state/language";
import { DeltaText, MoneyText } from "./money";

const KINDS = ["rupiah", "percent", "percent-exact"] as const;
const ARROWS = /[\u25B2\u25BC]/g;

afterEach(() => {
  cleanup();
  languageStore.set("id");
});

describe("DeltaText", () => {
  // Feature: bento-ui, Property 8: Direction rendering always carries an arrow and a sign
  it("Property 8: nonzero values carry one arrow and an explicit sign, zero carries neither", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...KINDS),
        fc.constantFrom("id" as const, "en" as const),
        fc.integer({ min: -1_000_000_000, max: 1_000_000_000 }),
        (kind, lang, n) => {
          languageStore.set(lang);
          const value = kind === "rupiah" ? rupiahFromApi(n) : bpsFromApi(n);
          const { container, unmount } = render(<DeltaText value={value} kind={kind} />);
          const text = container.textContent ?? "";
          unmount();
          const arrows = text.match(ARROWS) ?? [];
          if (n === 0) {
            expect(text).toBe("\u2013");
            expect(arrows).toHaveLength(0);
            expect(text).not.toMatch(/[+\u2212-]/);
          } else if (n > 0) {
            expect(arrows).toEqual(["\u25B2"]);
            expect(text).toContain("+");
            expect(text).not.toContain("\u2212");
          } else {
            expect(arrows).toEqual(["\u25BC"]);
            expect(text).toContain("\u2212");
            expect(text).not.toContain("+");
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("MoneyText fit (polish-v2 5.4, 5.5)", () => {
  it.each(["id", "en"] as const)("shows the full Rp amount without truncation in %s", (lang) => {
    languageStore.set(lang);
    const { container } = render(<MoneyText value={rupiahFromApi(999_999_999_999)} />);
    const el = container.querySelector("[data-money='rupiah']") as HTMLElement;
    expect(el.textContent).toMatch(/^Rp\s?999[.,]999[.,]999[.,]999$/);
    expect(el.className).toContain("whitespace-nowrap");
    expect(el.className).toContain("text-clip");
    expect(el.className).not.toMatch(/truncate|text-ellipsis|overflow-hidden/);
  });
});
