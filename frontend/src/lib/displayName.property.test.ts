// Feature: polish-v2, Property 12: Missing Display_Name falls back to a deterministic, readable name
// **Validates: Requirements 7.11**
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";

import { displayNameOrFallback } from "./displayName";

const word = fc.stringMatching(/^[a-z][a-z0-9]{0,8}$/);
const separator = fc.constantFrom("_", "-");
const keyArb = fc
  .tuple(word, fc.array(fc.tuple(separator, word), { maxLength: 4 }))
  .map(([first, rest]) => ({
    key: first + rest.map(([s, w]) => s + w).join(""),
    words: [first, ...rest.map(([, w]) => w)],
  }));
const langArb = fc.constantFrom<"id" | "en">("id", "en");
const nameArb = fc.string({ minLength: 1 }).filter((s) => s.trim().length > 0);

describe("Feature: polish-v2, Property 12", () => {
  it("falls back to separators-as-spaces with each word capitalized", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    fc.assert(
      fc.property(keyArb, langArb, ({ key, words }, lang) => {
        const expected = words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
        expect(displayNameOrFallback({ id: key }, lang)).toBe(expected);
        expect(displayNameOrFallback({ id: key, name_id: null, name_en: "" }, lang === "id" ? "id" : "en")).toBe(
          expected,
        );
      }),
      { numRuns: 100 },
    );
    warn.mockRestore();
  });

  it("returns a present Display_Name unchanged", () => {
    fc.assert(
      fc.property(keyArb, nameArb, nameArb, langArb, ({ key }, nameId, nameEn, lang) => {
        const result = displayNameOrFallback({ id: key, name_id: nameId, name_en: nameEn }, lang);
        expect(result).toBe(lang === "en" ? nameEn : nameId);
      }),
      { numRuns: 100 },
    );
  });
});
