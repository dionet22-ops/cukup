import { describe, expect, it } from "vitest";

import { bundleIndex, demoProfile, favoritesRankingKey, jsonResponse, liveFetch, offlineFetch } from "../test/bundle";
import { offlineStore } from "../state/offline";
import {
  configureApi,
  getRecipes,
  HttpError,
  MissingPriceApiError,
  OfflineMiss,
  ParseError,
  postDelta,
  postRanking,
  postRecipeBook,
  postSwaps,
  rankingBody,
  ValidationApiError,
} from "./api";
import { keyFor } from "./canonical";
import { rawInt } from "./money";

describe("request bodies match the demo bundle", () => {
  it("ranking body for the demo profile is a bundle key", () => {
    expect(bundleIndex.entries[keyFor("POST", "/api/v1/dishes/ranking", rankingBody(demoProfile()))]).toBeDefined();
  });

  it("the Buku Resep grid request (all recipes, GET /recipes order) is a bundle key", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    const ids = (await getRecipes()).data.recipes.map((r) => r.id);
    const result = await postRecipeBook(demoProfile(), ids);
    expect(result.data.ranked.length + result.data.unpriced.length).toBe(ids.length);
  });
});

describe("live mode", () => {
  it("parses a live response and clears the offline flag", async () => {
    offlineStore.set(true);
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    const result = await postRanking(demoProfile());
    expect(rawInt(result.data.ranked[0]!.cost_now)).toBe(14821);
    expect(offlineStore.get()).toBe(false);
  });

  it("maps 409 to MissingPriceApiError", async () => {
    configureApi({
      fetch: liveFetch(() =>
        jsonResponse(JSON.stringify({ detail: { code: "missing_price", commodity_ids: ["kecap_manis"], message: "x" } }), 409),
      ),
      offlineOnly: false,
    });
    const error = await postRanking(demoProfile()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(MissingPriceApiError);
    expect((error as MissingPriceApiError).commodityIds).toEqual(["kecap_manis"]);
  });

  it("maps 422 to ValidationApiError with field locations", async () => {
    configureApi({
      fetch: liveFetch(() => jsonResponse(JSON.stringify({ detail: [{ loc: ["body", "budget"], msg: "bad", type: "x" }] }), 422)),
      offlineOnly: false,
    });
    const error = await postRanking(demoProfile()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ValidationApiError);
    expect((error as ValidationApiError).issues[0]!.loc).toEqual(["body", "budget"]);
  });

  it("maps other errors to HttpError", async () => {
    configureApi({ fetch: liveFetch(() => jsonResponse("{}", 500)), offlineOnly: false });
    await expect(getRecipes()).rejects.toBeInstanceOf(HttpError);
  });

  it("rejects a float money value as ParseError", async () => {
    const key = favoritesRankingKey();
    configureApi({
      fetch: liveFetch((k) => {
        if (k !== key) return undefined;
        return jsonResponse(
          JSON.stringify({
            currency: "IDR",
            province: "nasional",
            period: "2026-11",
            price_snapshot_id: "x",
            period_prev: "2026-10",
            price_snapshot_id_prev: "y",
            ranked: [
              { recipe_id: "a", name_id: "A", name_en: "A", cost_prev: 1, cost_now: 14821.5, delta_rupiah: 1, delta_bps: 1, top_driver_commodity_id: null },
            ],
            unpriced: [],
          }),
        );
      }),
      offlineOnly: false,
    });
    await expect(postRanking(demoProfile())).rejects.toBeInstanceOf(ParseError);
  });
});

describe("offline", () => {
  it("falls back to the demo bundle on a network error and sets the offline flag", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: false });
    const result = await postRanking(demoProfile());
    expect(result.data.ranked[0]!.recipe_id).toBe("telur_balado");
    expect(offlineStore.get()).toBe(true);
  });

  it("offline-only build never calls the API", async () => {
    const fetchImpl = liveFetch();
    configureApi({ fetch: fetchImpl, offlineOnly: true });
    await postRanking(demoProfile());
    expect(fetchImpl.calls).toEqual([]);
  });

  it("maps a bundled 409 missing_price answer to MissingPriceApiError, not OfflineMiss (buku-resep R2.3)", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    const error = await postDelta(demoProfile(), "tumis_kangkung").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(MissingPriceApiError);
    expect((error as MissingPriceApiError).commodityIds).toContain("kecap_manis");
    const swaps = await postSwaps(demoProfile(), "semur_daging").catch((e: unknown) => e);
    expect(swaps).toBeInstanceOf(MissingPriceApiError);
  });

  it("raises OfflineMiss for input the bundle does not contain", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: false });
    const profile = { ...demoProfile(), overrides: { kecap_manis: 12000 } };
    await expect(postRanking(profile)).rejects.toBeInstanceOf(OfflineMiss);
  });
});
