/**
 * Copy rules (task 14.3, 14.4). Runs in `npm run lint` and `npm run lint:copy`, so a banned word
 * in id.json or en.json fails the lint step.
 */

import { describe, expect, it } from "vitest";

import { APPROVED_PHRASES, findBannedInEntry, findBannedWords, findFormalAddress, findHealthClaims } from "./banned";
import en from "./en.json";
import id from "./id.json";

describe("banned words", () => {
  it.each([
    ["id.json", id],
    ["en.json", en],
  ])("%s contains none", (_name, dict) => {
    const found = Object.entries(dict).flatMap(([key, text]) =>
      [...findBannedWords(key), ...findBannedInEntry(key, text)].map((w) => `${key}: ${w}`),
    );
    expect(found).toEqual([]);
  });

  it("allows the approved phrase only in its scoped key", () => {
    expect(findBannedInEntry("rencana.potentialSavings", "Potensi hemat bulan ini")).toEqual([]);
    expect(findBannedInEntry("rencana.potentialSavings", "Belanja hemat")).toEqual(["hemat"]);
    expect(findBannedInEntry("rencana.total", "Potensi hemat bulan ini")).toEqual(["hemat"]);
    expect(findBannedInEntry("bulanini.potential", id["bulanini.potential"])).toEqual([]);
    expect(findBannedInEntry("bulanini.potential", "Belanja hemat")).toEqual(["hemat"]);
  });

  it("catches inflected forms", () => {
    expect(findBannedWords("berhemat, menghemat, penghematan, pemboros, keborosan, mengirit")).toEqual([
      "berhemat",
      "menghemat",
      "penghematan",
      "pemboros",
      "keborosan",
      "mengirit",
    ]);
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
      .filter(([key, text]) => banned.test(APPROVED_PHRASES[key] ? text.split(APPROVED_PHRASES[key]).join("") : text))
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

describe("polish-v2 copy audit (Requirements 7.2, 7.6-7.9)", () => {
  it('id.json uses "kamu", never Anda or Bapak/Ibu', () => {
    const hits = Object.entries(id).flatMap(([key, text]) => findFormalAddress(text).map((w) => `${key}: ${w}`));
    expect(hits).toEqual([]);
    expect(findFormalAddress("Anda dan Bapak/Ibu")).toEqual(["anda", "bapak/ibu"]);
  });

  it('onboarding questions address the reader as "kamu"', () => {
    expect(id["onb.province.q"]).toMatch(/\bkamu\b/i);
    expect(id["onb.youTyped"]).toMatch(/^Kamu\b/);
  });

  it("the approved phrase appears only in the two approved keys", () => {
    const keys = Object.entries(id)
      .filter(([, text]) => /hemat/i.test(text))
      .map(([key]) => key)
      .sort();
    expect(keys).toEqual(Object.keys(APPROVED_PHRASES).sort());
    expect(Object.keys(APPROVED_PHRASES)).toHaveLength(2);
  });

  it('titles the Dompet screen "Uang" in nav and heading', () => {
    expect(id["dompet.title"]).toBe("Uang");
    expect(id["nav.wallet"]).toBe("Uang");
    expect(id["tabs.uang"]).toBe("Uang");
  });

  it("labels the child portion as a cost assumption with no nutrition or health words", () => {
    expect(id["onb.childNote"]).toMatch(/^Asumsi biaya/);
    expect(en["onb.childNote"]).toMatch(/^Cost assumption/);
    expect(findHealthClaims(id["onb.childNote"])).toEqual([]);
    expect(findHealthClaims(en["onb.childNote"])).toEqual([]);
    expect(findHealthClaims("nutrition, gizi, healthy, sehat")).toEqual(["nutrition", "gizi", "healthy", "sehat"]);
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
