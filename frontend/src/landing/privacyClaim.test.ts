/** polish-v2 task 8.4: the privacy line is shown only if no request sends household data (Requirements 10.5, 10.6). */

import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { PRIVACY_CLAIM_VERIFIED } from "./TrustSections";

const SRC = resolve(__dirname, "..");
const NETWORK = /\b(fetch|XMLHttpRequest|sendBeacon)\b/;
const BODY = /\bbody\s*:|\.send\(|sendBeacon\(/;
const HOUSEHOLD = /householdBody|rankingBody|deltaBody|swapsBody|\badults\b|\bchildren\b|childFactorPermille|\bprovince\b|favoriteRecipeIds|\bbudget\b/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(p);
    if (!/\.(ts|tsx)$/.test(e.name) || /\.(test|spec)\.(ts|tsx)$/.test(e.name)) return [];
    if (p.includes(`${join(SRC, "test")}`)) return [];
    return [p];
  });
}

/** Non-test files that make a network call carrying a body and also reference household data. */
export function householdSenders(): string[] {
  return sourceFiles(SRC).filter((f) => {
    const text = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    return NETWORK.test(text) && BODY.test(text) && HOUSEHOLD.test(text);
  });
}

describe("privacy claim gate", () => {
  it("is true only when the scan finds no request that sends household data", () => {
    const senders = householdSenders();
    expect(PRIVACY_CLAIM_VERIFIED).toBe(senders.length === 0);
  });

  it("finds the known plan-request sender (sanity check for the scan)", () => {
    const senders = householdSenders().map((f) => f.replace(/\\/g, "/"));
    expect(senders.some((f) => f.endsWith("lib/api.ts"))).toBe(true);
  });
});
