/**
 * Test access to the generated demo bundle (public/demo-bundle), i.e. real backend responses
 * produced by scripts/make_demo_bundle.py. Expected values in tests come from here.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { rankingBody } from "../lib/api";
import { keyFor } from "../lib/canonical";
import { demoHouseholdResponse } from "../lib/schemas";
import { profileFromDemo, type Profile } from "../state/profile";

const DIR = resolve(process.cwd(), "public/demo-bundle");

export interface BundleEntry {
  file: string;
  status: number;
  request: { method: string; path: string; body: unknown };
}

export interface BundleIndex {
  version: number;
  price_snapshot_prev: string;
  price_snapshot_now: string;
  entries: Record<string, BundleEntry>;
}

/** Request parsed back from a bundle key ("<METHOD> <path>[ <canonical body>]"). */
export function requestFromKey(key: string): BundleEntry["request"] {
  const first = key.indexOf(" ");
  const second = key.indexOf(" ", first + 1);
  const method = key.slice(0, first);
  if (second < 0) return { method, path: key.slice(first + 1), body: null };
  return { method, path: key.slice(first + 1, second), body: JSON.parse(key.slice(second + 1)) as unknown };
}

type RawIndex = Omit<BundleIndex, "entries"> & {
  entries: Record<string, Omit<BundleEntry, "request"> & { request?: BundleEntry["request"] }>;
};

const rawIndex = JSON.parse(readFileSync(resolve(DIR, "index.json"), "utf8")) as RawIndex;

/**
 * The bundle index with a `request` on every entry. The generator leaves `request` out of the
 * single-slot schedule variants to keep index.json small; for those it is rebuilt from the key.
 */
export const bundleIndex: BundleIndex = {
  ...rawIndex,
  entries: Object.fromEntries(
    Object.entries(rawIndex.entries).map(([key, e]) => [key, { ...e, request: e.request ?? requestFromKey(key) }]),
  ),
};

/** Keys whose entry in index.json carries no stored `request` (the single-slot schedule variants). */
export const keyOnlyBundleKeys = Object.keys(rawIndex.entries).filter((k) => rawIndex.entries[k]?.request === undefined);

export function bundleText(file: string): string {
  return readFileSync(resolve(DIR, file), "utf8");
}

export function bundleJson(key: string): unknown {
  const entry = bundleIndex.entries[key];
  if (!entry) throw new Error(`no bundle entry for ${key}`);
  return JSON.parse(bundleText(entry.file));
}

/** First entry whose key starts with `prefix`. */
export function findEntry(prefix: string): [string, BundleEntry] {
  const found = Object.entries(bundleIndex.entries).find(([key]) => key.startsWith(prefix));
  if (!found) throw new Error(`no bundle entry starting with ${prefix}`);
  return found;
}

/**
 * Bundle key of the favourites ranking the Beranda / Bulan ini screens send. The bundle also holds a
 * ranking over all recipes (Buku Resep grid), so a prefix search is ambiguous.
 */
export function favoritesRankingKey(): string {
  return keyFor("POST", "/api/v1/dishes/ranking", rankingBody(demoProfile()));
}

export function demoProfile(): Profile {
  const demo = demoHouseholdResponse.parse(bundleJson("GET /api/v1/demo/household"));
  return profileFromDemo(demo.household);
}

const json = (body: string, status = 200) =>
  new Response(body, { status, headers: { "Content-Type": "application/json" } });

function serveStatic(url: string): Response | null {
  const prefix = "/demo-bundle/";
  if (!url.startsWith(prefix)) return null;
  const name = url.slice(prefix.length);
  if (name === "index.json") return json(readFileSync(resolve(DIR, "index.json"), "utf8"));
  try {
    return json(bundleText(name));
  } catch {
    return new Response("not found", { status: 404 });
  }
}

/** Network down: API calls throw like fetch does offline; bundle files are served. */
export function offlineFetch() {
  return async (url: string): Promise<Response> => {
    const file = serveStatic(url);
    if (file) return file;
    throw new TypeError("Failed to fetch");
  };
}

/**
 * Backend up: API calls are answered from the bundle by canonical key. `override` can replace a
 * response (return a Response) for a key; unknown keys get HTTP 404.
 */
export function liveFetch(override?: (key: string) => Response | undefined) {
  const calls: string[] = [];
  const fetchImpl = async (url: string, init?: RequestInit): Promise<Response> => {
    const file = serveStatic(url);
    if (file) return file;
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : undefined;
    const key = keyFor(method, url, body);
    calls.push(key);
    const replaced = override?.(key);
    if (replaced) return replaced;
    const entry = bundleIndex.entries[key];
    if (!entry) return json(JSON.stringify({ detail: "not in bundle" }), 404);
    // A stored Engine refusal (409 missing_price) is answered with its real status.
    return json(bundleText(entry.file), entry.status);
  };
  return Object.assign(fetchImpl, { calls });
}

export { json as jsonResponse };
