import { describe, expect, it } from "vitest";

import { demoProfile } from "../test/bundle";
import type { ScheduleSlot } from "../state/schedule";
import { configureApi, postBudgetRemaining, postScheduleCost, postScheduleNeeds, scheduleNeedsBody } from "./api";
import { rawInt } from "./money";
import * as S from "./schemas";

const meta = { currency: "IDR", province: "nasional", period: "2026-11", price_snapshot_id: "snap-1" };

const costBody = {
  ...meta,
  slots: [
    {
      date: "2026-11-23",
      meal: "siang",
      recipe_id: "telur_balado",
      portions: 1,
      cost: 41664,
      complete: true,
      missing_commodity_ids: [],
    },
  ],
  total: 41664,
  complete: true,
  missing_commodity_ids: [],
};

const line = {
  commodity_id: "telur_ayam_ras",
  unit: "g",
  total_qty_base: 200,
  qty_family_base: 600,
  price_per_ref_unit: 30000,
  cost: 18000,
  source_tag: "official",
  is_stale: false,
  badge: "official",
};

const needsList = { lines: [line], total: 18000, complete: true, missing_commodity_ids: [] };
const needsBody = {
  ...meta,
  weeks: [{ week_start: "2026-11-23", ...needsList }],
  shopping_list: needsList,
  total: 18000,
  complete: true,
  missing_commodity_ids: [],
  subtracted: [],
};

const slots: ScheduleSlot[] = [{ date: "2026-11-23", meal: "siang", recipeId: "telur_balado", portions: 1 }];

function capture(body: unknown) {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  configureApi({
    offlineOnly: false,
    fetch: async (url, init) => {
      calls.push({ url, body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown> });
      return new Response(JSON.stringify(body), { status: 200 });
    },
  });
  return calls;
}

describe("schedule schemas", () => {
  it("parse a cost response and wrap money in opaque types", () => {
    const parsed = S.scheduleCostResponse.parse(costBody);
    expect(rawInt(parsed.total)).toBe(41664);
    expect(rawInt(parsed.slots[0]!.cost)).toBe(41664);
    expect(parsed.delta).toBeUndefined();
  });

  it("accept a signed delta with compare_to fields", () => {
    const parsed = S.scheduleCostResponse.parse({
      ...costBody,
      compare_to_total: 50000,
      compare_to_complete: false,
      delta: -8336,
    });
    expect(rawInt(parsed.delta!)).toBe(-8336);
  });

  it("reject float and string money", () => {
    expect(S.scheduleCostResponse.safeParse({ ...costBody, total: 41664.5 }).success).toBe(false);
    expect(S.scheduleCostResponse.safeParse({ ...costBody, total: "41664" }).success).toBe(false);
    expect(S.scheduleCostResponse.safeParse({ ...costBody, delta: 1.5 }).success).toBe(false);
  });

  it("parse a needs response, keeping an unpriced line as null (never zero)", () => {
    const unpriced = { ...line, price_per_ref_unit: null, cost: null, source_tag: null, badge: "reference_estimate" };
    const parsed = S.scheduleNeedsResponse.parse({
      ...needsBody,
      shopping_list: { ...needsList, lines: [line, unpriced], complete: false, missing_commodity_ids: ["telur_ayam_ras"] },
    });
    expect(parsed.shopping_list.lines[1]!.cost).toBeNull();
    expect(rawInt(parsed.shopping_list.lines[0]!.cost!)).toBe(18000);
    expect(S.scheduleNeedsResponse.safeParse({ ...needsBody, total: 1.5 }).success).toBe(false);
  });

  it("parse a budget response with a negative remaining", () => {
    const parsed = S.budgetRemainingResponse.parse({
      currency: "IDR",
      price_snapshot_id: null,
      budget: 1000,
      actual_spend: 1500,
      remaining: -500,
    });
    expect(rawInt(parsed.remaining)).toBe(-500);
    expect(S.budgetRemainingResponse.safeParse({ currency: "USD" }).success).toBe(false);
  });
});

describe("schedule API client", () => {
  it("posts /schedule/cost with snake_case slots and no compare_to by default", async () => {
    const calls = capture(costBody);
    const result = await postScheduleCost(demoProfile(), slots);
    expect(rawInt(result.data.total)).toBe(41664);
    expect(calls[0]!.url).toBe("/api/v1/schedule/cost");
    expect(calls[0]!.body.slots).toEqual([
      { date: "2026-11-23", meal: "siang", recipe_id: "telur_balado", portions: 1 },
    ]);
    expect("compare_to" in calls[0]!.body).toBe(false);
  });

  it("sends compare_to when given", async () => {
    const calls = capture(costBody);
    await postScheduleCost(demoProfile(), slots, []);
    expect(calls[0]!.body.compare_to).toEqual([]);
  });

  it("posts /schedule/needs without owned unless confirmed", async () => {
    const calls = capture(needsBody);
    await postScheduleNeeds(demoProfile(), slots);
    expect("owned" in calls[0]!.body).toBe(false);
    expect("owned" in scheduleNeedsBody(demoProfile(), slots)).toBe(false);
    await postScheduleNeeds(demoProfile(), slots, ["telur_ayam_ras", "cabai"]);
    expect(calls[1]!.url).toBe("/api/v1/schedule/needs");
    expect(calls[1]!.body.owned).toEqual(["cabai", "telur_ayam_ras"]);
  });

  it("posts /budget/remaining with whole rupiah", async () => {
    const calls = capture({
      currency: "IDR",
      price_snapshot_id: null,
      budget: 3000000,
      actual_spend: 0,
      remaining: 3000000,
    });
    const result = await postBudgetRemaining(3000000);
    expect(calls[0]!.url).toBe("/api/v1/budget/remaining");
    expect(calls[0]!.body).toEqual({ budget: 3000000, purchases: [] });
    expect(rawInt(result.data.remaining)).toBe(3000000);
  });

  it("sends the purchase amounts as a list and reads the Engine actual_spend", async () => {
    const calls = capture({
      currency: "IDR",
      price_snapshot_id: null,
      budget: 1000,
      actual_spend: 350,
      remaining: 650,
    });
    const result = await postBudgetRemaining(1000, [100, 250]);
    expect(calls[0]!.body).toEqual({ budget: 1000, purchases: [100, 250] });
    expect(rawInt(result.data.actual_spend)).toBe(350);
  });
});
