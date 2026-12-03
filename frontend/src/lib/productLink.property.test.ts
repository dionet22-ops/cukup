import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { parseProductLink } from "./productLink";

const RUNS = { numRuns: 150 };

describe("Feature: superapp-v1, Property 10: Product link validation", () => {
  // Validates: Requirements 14.2, 14.3, 14.4
  const hostArb = fc.stringMatching(/^[a-z][a-z0-9]{0,10}(\.[a-z]{2,5}){1,2}$/);
  const pathArb = fc.stringMatching(/^(\/[a-zA-Z0-9_-]{0,8}){0,3}$/);
  const wsArb = fc.stringMatching(/^[ \t\r\n]{0,3}$/);

  it("accepts http and https URLs with a host, and the url has no surrounding whitespace", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("http", "https", "HTTP", "Https"),
        hostArb,
        pathArb,
        wsArb,
        wsArb,
        (scheme, host, path, lead, trail) => {
          const result = parseProductLink(`${lead}${scheme}://${host}${path}${trail}`);
          expect(result.ok).toBe(true);
          if (result.ok) {
            expect(result.url).not.toBeNull();
            expect(result.url).toBe(result.url?.trim());
            expect(result.url).toMatch(/^https?:\/\/[^/]/);
          }
        },
      ),
      RUNS,
    );
  });

  const badSchemes = ["javascript", "data", "file", "ftp", "JavaScript", "DATA", "FiLe", "Ftp", "mailto", "ws", "blob"];
  const junkArb = fc.stringMatching(/^[a-zA-Z0-9/._-]{0,20}$/);
  const ctrlArb = fc
    .array(fc.integer({ min: 0, max: 32 }), { maxLength: 3 })
    .map((codes) => String.fromCharCode(...codes));

  it("rejects every other scheme, including mixed case and leading whitespace or control characters", () => {
    fc.assert(
      fc.property(fc.constantFrom(...badSchemes), junkArb, ctrlArb, (scheme, rest, lead) => {
        const result = parseProductLink(`${lead}${scheme}:${rest}`);
        expect(result.ok).toBe(false);
      }),
      RUNS,
    );
  });

  it("rejects the explicit dangerous examples", () => {
    for (const raw of [
      "javascript:alert(1)",
      "  JAVASCRIPT:alert(1)",
      "\u0001javascript:alert(1)",
      "data:text/html,<script>1</script>",
      "file:///etc/passwd",
      "ftp://example.com/x",
      "\tFTP://example.com",
    ]) {
      expect(parseProductLink(raw).ok).toBe(false);
    }
  });

  it("treats empty or blank text as ok with url null", () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[ \t\r\n]{0,6}$/), (blank) => {
        expect(parseProductLink(blank)).toEqual({ ok: true, url: null });
      }),
      RUNS,
    );
  });

  it("never throws, and ok implies empty or an http(s) URL", () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.string({ unit: "binary" })), (raw) => {
        const result = parseProductLink(raw);
        if (result.ok && result.url !== null) {
          expect(result.url).toMatch(/^https?:\/\//i);
          expect(result.url).toBe(result.url.trim());
        }
        if (result.ok && result.url === null) expect(raw.trim()).toBe("");
      }),
      RUNS,
    );
  });
});
