/**
 * Copy rules (task 14.3, 14.4). Runs in `npm run lint` and `npm run lint:copy`, so a banned word
 * in id.json or en.json fails the lint step.
 */

import { describe, expect, it } from "vitest";

import { findBannedWords } from "./banned";
import en from "./en.json";
import id from "./id.json";

describe("banned words", () => {
  it.each([
    ["id.json", id],
    ["en.json", en],
  ])("%s contains none", (_name, dict) => {
    const found = Object.entries(dict).flatMap(([key, text]) => findBannedWords(`${key} ${text}`).map((w) => `${key}: ${w}`));
    expect(found).toEqual([]);
  });

  it("the checker catches banned words (bad fixture)", () => {
    expect(findBannedWords("Jangan boros, belanja HEMAT dan irit!")).toEqual(["boros", "hemat", "irit"]);
    expect(findBannedWords("A frugal, wasteful cheapskate")).toEqual(["frugal", "wasteful", "cheapskate"]);
    expect(findBannedWords("spirit, ruang napas, tukar pintar")).toEqual([]);
  });
});

describe("bento copy (Requirements 14.1, 17.3)", () => {
  const banned = /\b(boros|irit|hemat)\b/i;

  it.each([
    ["id.json", id],
    ["en.json", en],
  ])("%s has no boros/irit/hemat in any value", (_name, dict) => {
    const hits = Object.entries(dict as Record<string, string>)
      .filter(([, text]) => banned.test(text))
      .map(([key]) => key);
    expect(hits).toEqual([]);
  });

  it("covers the bento areas with at least one key each", () => {
    for (const prefix of ["bulan.", "rencana.", "minggu.", "detail.", "pasar.", "harga.", "dompet.", "tunda."]) {
      expect(Object.keys(id).some((k) => k.startsWith(prefix)), prefix).toBe(true);
    }
  });

  it('uses "Sisa uang bebas" for dompet.free in id', () => {
    expect(id["dompet.free"]).toBe("Sisa uang bebas");
  });
});

describe("dictionaries", () => {
  it("have identical keys", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(id).sort());
  });

  it("have no empty strings", () => {
    for (const dict of [id, en]) {
      for (const [key, text] of Object.entries(dict)) expect(text.trim(), key).not.toBe("");
    }
  });

  it("use the same placeholders in both languages", () => {
    const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const key of Object.keys(id) as (keyof typeof id)[]) {
      expect(params(en[key]), key).toEqual(params(id[key]));
    }
  });
});
