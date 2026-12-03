/**
 * polish-v2 task 6.4: the Rencana Decision_Card (Requirement 4). Expected values come from the
 * demo bundle's engine output, never recomputed here (dates are calendar formatting only).
 */

import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { configureApi } from "../../lib/api";
import { formatRupiah } from "../../lib/format";
import { rupiahFromApi } from "../../lib/money";
import { profileStore } from "../../state/profile";
import { swapsStore } from "../../state/swaps";
import { bundleJson, demoProfile, findEntry, jsonResponse, liveFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";
import { decisionCardEnabled, planDayDate } from "./decisionCard";

const rp = (n: number) => formatRupiah(rupiahFromApi(n));
type Change = {
  kind: string;
  savings: number;
  from_commodity: string | null;
  to_commodity: string | null;
  recipe_id: string | null;
  affected_meals?: number;
  first_day?: number | null;
  last_day?: number | null;
};
const [planKey] = findEntry("POST /api/v1/plan {");
const planJson = bundleJson(planKey) as {
  period: string;
  plan: { total: number; baseline_total: number; budget: number; changes: Change[] };
};
const change = planJson.plan.changes.find((c) => c.kind === "swap") as Change;
const commodities = (bundleJson("GET /api/v1/commodities") as { commodities: { id: string; name_id: string }[] })
  .commodities;
const recipes = (bundleJson("GET /api/v1/recipes") as { recipes: { id: string; name_id: string }[] }).recipes;
const nameId = (list: { id: string; name_id: string }[], id: string | null) => list.find((x) => x.id === id)?.name_id;

function render(override?: (key: string) => Response | undefined) {
  configureApi({ fetch: liveFetch(override), offlineOnly: false });
  profileStore.set(demoProfile());
  swapsStore.set({ accepted: [], skipped: [] });
  return renderApp("/app/rencana");
}

afterEach(() => vi.restoreAllMocks());

describe("Rencana Decision_Card", () => {
  it("shows the engine facts, both actions and the undo note", async () => {
    render();
    expect(await screen.findByTestId("preview-label")).toHaveTextContent("Usulan · belum diterapkan");
    expect(screen.getByTestId("decision-from")).toHaveTextContent(nameId(commodities, change.from_commodity) ?? "");
    expect(screen.getByTestId("decision-to")).toHaveTextContent(nameId(commodities, change.to_commodity) ?? "");
    expect(screen.getByTestId("decision-dish")).toHaveTextContent(nameId(recipes, change.recipe_id) ?? "");
    expect(screen.getByTestId("decision-meals")).toHaveTextContent(`${change.affected_meals} kali makan`);
    const start = Number(planDayDate(planJson.period, change.first_day ?? -1)?.slice(8));
    const end = Number(planDayDate(planJson.period, change.last_day ?? -1)?.slice(8));
    expect(screen.getByTestId("decision-period")).toHaveTextContent(new RegExp(`^${start} .+ – ${end} `));
    expect(screen.getByTestId("decision-savings")).toHaveTextContent("Potensi hemat bulan ini");
    expect(screen.getByTestId("decision-savings")).toHaveTextContent(rp(change.savings));
    // One swap in the demo plan: the total after it is the engine's planned total.
    expect(screen.getByTestId("decision-total-after")).toHaveTextContent(rp(planJson.plan.total));
    if (planJson.plan.total > planJson.plan.budget) {
      expect(screen.getByTestId("decision-gap")).toHaveTextContent(rp(planJson.plan.total - planJson.plan.budget));
    } else {
      expect(screen.queryByTestId("decision-gap")).not.toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: "Terima perubahan" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: `Tetap pakai ${nameId(commodities, change.from_commodity)}` }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("decision-undo-note")).toHaveTextContent("Bisa dibatalkan setelah diterima");
    expect(document.body.textContent ?? "").not.toMatch(/rasa(nya)? sama|gizi(nya)? sama|sama enak|identik/i);
  });

  it("shows 'tidak tersedia' and disables accept when the engine meal facts are missing", async () => {
    const stripped = {
      ...planJson,
      plan: {
        ...planJson.plan,
        changes: planJson.plan.changes.map((c) => {
          const rest: Partial<Change> = { ...c };
          delete rest.affected_meals;
          delete rest.first_day;
          delete rest.last_day;
          return rest;
        }),
      },
    };
    render((key) => (key === planKey ? jsonResponse(JSON.stringify(stripped)) : undefined));
    expect(await screen.findByTestId("decision-meals")).toHaveTextContent("tidak tersedia");
    expect(screen.getByTestId("decision-period")).toHaveTextContent("tidak tersedia");
    expect(screen.getByRole("button", { name: "Terima perubahan" })).toBeDisabled();
    expect(screen.getByTestId("decision-facts-missing")).toBeInTheDocument();
  });
});

describe("decisionCardEnabled", () => {
  const all = {
    mealCount: 12,
    mealPeriod: { start: "2026-11-01", end: "2026-11-28" },
    potentialSavings: rupiahFromApi(1),
    totalAfter: rupiahFromApi(2),
    remainingGap: rupiahFromApi(0),
  };
  it("is enabled only when every fact is present", () => {
    expect(decisionCardEnabled(all)).toBe(true);
    for (const key of Object.keys(all) as (keyof typeof all)[]) {
      expect(decisionCardEnabled({ ...all, [key]: null }), key).toBe(false);
    }
  });
  it("maps plan days to calendar dates inside the month only", () => {
    expect(planDayDate("2026-11", 0)).toBe("2026-11-01");
    expect(planDayDate("2026-11", 29)).toBe("2026-11-30");
    expect(planDayDate("2026-11", 30)).toBeNull();
  });
});
