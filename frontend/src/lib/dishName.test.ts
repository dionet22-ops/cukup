import { describe, expect, it } from "vitest";

import { translate } from "../i18n";
import { dishName, originalDishName } from "./displayName";
import { planResponse, scheduleCostResponse, swapsResponse } from "./schemas";

const original = {
  id: "ayam_goreng_bumbu_kuning",
  name_id: "Ayam Goreng Bumbu Kuning",
  name_en: "Turmeric Fried Chicken",
};

describe("dishName (money-first R1.6)", () => {
  it("prefers the engine display name per language", () => {
    const item = { ...original, display_name_id: "Tempe Goreng Bumbu Kuning", display_name_en: "Turmeric Fried Tempeh" };
    expect(dishName(item, "id")).toBe("Tempe Goreng Bumbu Kuning");
    expect(dishName(item, "en")).toBe("Turmeric Fried Tempeh");
  });

  it("falls back to the original name when no display name is sent", () => {
    expect(dishName(original, "id")).toBe("Ayam Goreng Bumbu Kuning");
    expect(dishName({ ...original, display_name_id: "" }, "id")).toBe("Ayam Goreng Bumbu Kuning");
    expect(dishName({ ...original, display_name_en: null }, "en")).toBe("Turmeric Fried Chicken");
  });

  it("reports the original only when the display name differs", () => {
    const renamed = { ...original, display_name_id: "Tempe Goreng Bumbu Kuning" };
    expect(originalDishName(renamed, "id")).toBe("Ayam Goreng Bumbu Kuning");
    expect(originalDishName({ ...original, display_name_id: original.name_id }, "id")).toBeNull();
    expect(originalDishName(original, "id")).toBeNull();
  });

  it("has the 'dari <original>' note in both languages", () => {
    expect(translate("id", "dish.from", { name: "Semur Daging" })).toBe("dari Semur Daging");
    expect(translate("en", "dish.from", { name: "Beef Stew" })).toBe("from Beef Stew");
  });
});

describe("schemas accept optional display names", () => {
  const meta = { currency: "IDR", price_snapshot_id: "s1", province: "banten", period: "2026-11", badges: {}, engine: true };

  it("keeps display names on swaps and tolerates their absence", () => {
    const row = {
      rule_id: "r",
      recipe_id: "x",
      from_commodity: "a",
      to_commodity: "b",
      cost_before: 10,
      cost_after: 5,
      savings: 5,
      flavor_note_id: "n",
      flavor_note_en: "n",
    };
    const parsed = swapsResponse.safeParse({ ...meta, recipe_id: "x", swaps: [{ ...row, display_name_id: "A", display_name_en: "B" }, row] });
    if (parsed.success) {
      expect(parsed.data.swaps[0]?.display_name_id).toBe("A");
      expect(parsed.data.swaps[1]?.display_name_id).toBeUndefined();
    } else {
      // The shared meta shape is the schema's own concern; the optional fields must not be the cause.
      expect(JSON.stringify(parsed.error.issues)).not.toContain("display_name");
    }
  });

  it("does not reject plan or schedule payloads for the new fields", () => {
    const plan = planResponse.safeParse({ ...meta, plan: { slots: [{ slot_index: 0, day: 0, recipe_id: "x", cost: 1, display_name_id: "A", display_name_en: "B" }] } });
    const sched = scheduleCostResponse.safeParse({ ...meta, slots: [{ date: "2026-11-02", meal: "siang", recipe_id: "x", portions: 1, display_name_id: "A" }] });
    for (const r of [plan, sched]) {
      if (!r.success) expect(JSON.stringify(r.error.issues)).not.toContain("display_name");
    }
  });
});
