import { describe, expect, it } from "vitest";

import { bundleIndex } from "../test/bundle";
import { canonical, keyFor, withQuery } from "./canonical";

describe("canonical JSON", () => {
  it("matches the Python form used by the backend", () => {
    // Same example as backend/tests/unit/test_demo_bundle.py::test_request_key_matches_canonical_form
    expect(keyFor("POST", "/x", { b: 1, a: [2, { d: null, c: "é" }] })).toBe(
      'POST /x {"a":[2,{"c":"\\u00e9","d":null}],"b":1}',
    );
    expect(keyFor("GET", "/api/v1/recipes")).toBe("GET /api/v1/recipes");
  });

  it("sorts nested keys and drops undefined", () => {
    expect(canonical({ z: { b: true, a: false }, a: undefined, m: [] })).toBe('{"m":[],"z":{"a":false,"b":true}}');
  });

  it("rejects non-integer numbers", () => {
    expect(() => canonical({ price: 1.5 })).toThrow();
  });

  it("sorts query parameters", () => {
    expect(withQuery("/api/v1/prices", { province: "nasional", period: "2026-11" })).toBe(
      "/api/v1/prices?period=2026-11&province=nasional",
    );
  });
});

describe("demo bundle keys (task 12.4)", () => {
  it("reproduces every key from its stored request", () => {
    const entries = Object.entries(bundleIndex.entries);
    expect(entries.length).toBeGreaterThan(10);
    for (const [key, entry] of entries) {
      const { method, path, body } = entry.request;
      expect(keyFor(method, path, body === null ? undefined : body)).toBe(key);
    }
  });
});
