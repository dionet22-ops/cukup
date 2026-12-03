import { describe, expect, it } from "vitest";
import type { z } from "zod";

import { bundleIndex, bundleJson, favoritesRankingKey } from "../test/bundle";
import { rawInt } from "./money";
import * as S from "./schemas";

function schemaFor(path: string): z.ZodTypeAny {
  if (path === "/api/v1/recipes") return S.recipesResponse;
  if (path === "/api/v1/commodities") return S.commoditiesResponse;
  if (path === "/api/v1/demo/household") return S.demoHouseholdResponse;
  if (path.startsWith("/api/v1/prices")) return S.pricesResponse;
  if (path === "/api/v1/dishes/ranking") return S.rankingResponse;
  if (/^\/api\/v1\/dishes\/[^/]+\/delta$/.test(path)) return S.deltaResponse;
  if (path === "/api/v1/swaps/evaluate") return S.swapsResponse;
  if (path === "/api/v1/swaps/monthly-impact") return S.monthlyImpactResponse;
  if (path === "/api/v1/plan") return S.planResponse;
  if (path === "/api/v1/plan/shopping-list") return S.shoppingResponse;
  if (path === "/api/v1/market/movers") return S.moversResponse;
  if (path === "/api/v1/dompet/breathing-room") return S.breathingRoomResponse;
  if (path === "/api/v1/budget/impact") return S.budgetImpactResponse;
  if (path === "/api/v1/tunda/hours-of-work") return S.hoursResponse;
  if (path === "/api/v1/explain") return S.explainResponse;
  if (path === "/api/v1/schedule/cost") return S.scheduleCostResponse;
  if (path === "/api/v1/schedule/needs") return S.scheduleNeedsResponse;
  if (path === "/api/v1/budget/remaining") return S.budgetRemainingResponse;
  throw new Error(`no schema for ${path}`);
}

describe("schemas against real backend responses (demo bundle)", () => {
  it.each(Object.entries(bundleIndex.entries))("%s", (key, entry) => {
    // buku-resep R2.2: stored Engine refusals are 409 `missing_price` bodies.
    const schema = entry.status === 409 ? S.missingPriceBody : schemaFor(entry.request.path);
    expect([200, 409]).toContain(entry.status);
    const result = schema.safeParse(bundleJson(key));
    expect(result.success, result.success ? "" : result.error.message).toBe(true);
  });

  it("wraps money fields in opaque types", () => {
    const ranking = S.rankingResponse.parse(bundleJson(favoritesRankingKey()));
    const first = ranking.ranked[0]!;
    expect(typeof first.cost_now).toBe("object");
    expect(rawInt(first.cost_now)).toBe(14821);
  });
});

describe("non-integer money is rejected (Requirement 2.6)", () => {
  const base = {
    currency: "IDR",
    province: "nasional",
    period: "2026-11",
    price_snapshot_id: "x",
    period_prev: "2026-10",
    price_snapshot_id_prev: "y",
    unpriced: [],
  };
  const row = {
    recipe_id: "a",
    name_id: "A",
    name_en: "A",
    cost_prev: 1,
    cost_now: 2,
    delta_rupiah: 1,
    delta_bps: 100,
    top_driver_commodity_id: null,
  };

  it.each([
    ["float", { cost_now: 2.5 }],
    ["string", { cost_now: "2" }],
    ["missing", { cost_now: undefined }],
    ["float bps", { delta_bps: 1.5 }],
  ])("%s", (_name, patch) => {
    const result = S.rankingResponse.safeParse({ ...base, ranked: [{ ...row, ...patch }] });
    expect(result.success).toBe(false);
  });

  it("accepts null basis points (undefined change)", () => {
    expect(S.rankingResponse.safeParse({ ...base, ranked: [{ ...row, delta_bps: null }] }).success).toBe(true);
  });
});
