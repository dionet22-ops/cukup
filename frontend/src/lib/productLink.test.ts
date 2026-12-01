/** superapp-v1 task 5.1, Requirements 14.2 to 14.4: product link parsing. */

import { describe, expect, it } from "vitest";

import { PRODUCT_LINK_MAX_LENGTH, parseProductLink } from "./productLink";

describe("parseProductLink", () => {
  it("accepts http and https", () => {
    expect(parseProductLink("https://shop.example/p/1")).toEqual({ ok: true, url: "https://shop.example/p/1" });
    expect(parseProductLink("http://shop.example/p")).toEqual({ ok: true, url: "http://shop.example/p" });
  });

  it("trims, and treats empty or blank as no link", () => {
    expect(parseProductLink("  https://shop.example/a  ")).toEqual({ ok: true, url: "https://shop.example/a" });
    expect(parseProductLink("")).toEqual({ ok: true, url: null });
    expect(parseProductLink("   ")).toEqual({ ok: true, url: null });
  });

  it("rejects a missing scheme as invalid", () => {
    expect(parseProductLink("shop.example/p")).toEqual({ ok: false, reason: "invalid" });
    expect(parseProductLink("//shop.example")).toEqual({ ok: false, reason: "invalid" });
  });

  it.each(["javascript:alert(1)", "JavaScript:alert(1)", "data:text/html,<b>x</b>", "file:///etc/passwd", "ftp://shop.example/x", "mailto:a@b.co"])(
    "rejects scheme in %s",
    (raw) => {
      expect(parseProductLink(raw)).toEqual({ ok: false, reason: "scheme" });
    },
  );

  it("rejects spaces inside the link", () => {
    expect(parseProductLink("https://shop .example/p")).toEqual({ ok: false, reason: "invalid" });
    expect(parseProductLink("https://shop.example/a b")).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects a very long link and accepts one at the limit", () => {
    const prefix = "https://shop.example/";
    expect(parseProductLink(prefix + "a".repeat(PRODUCT_LINK_MAX_LENGTH))).toEqual({ ok: false, reason: "invalid" });
    const atLimit = prefix + "a".repeat(PRODUCT_LINK_MAX_LENGTH - prefix.length);
    expect(parseProductLink(atLimit).ok).toBe(true);
  });
});
