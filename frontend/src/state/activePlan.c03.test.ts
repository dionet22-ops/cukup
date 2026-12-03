/**
 * polish-v2 task 1.3, finding C03 (Requirements 3.1, 3.3, 3.15): red regression for the suggestion
 * lifecycle. Case A: previewing a suggestion changes nothing. Case B: after accepting one of
 * several swaps the displayed total is the total implied by the accepted subset.
 * Fictional fixture only: the real plan response plus two extra invented changes.
 */

import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { configureApi } from "../lib/api";
import { formatRupiah } from "../lib/format";
import { rupiahFromApi } from "../lib/money";
import { swapsStore } from "./swaps";
import { profileStore } from "./profile";
import { bundleJson, demoProfile, findEntry, jsonResponse, liveFetch } from "../test/bundle";
import { renderApp } from "../test/render";

type Plan = {
  plan: { changes: Record<string, unknown>[]; total: number; baseline_total: number; total_savings: number };
};

const [planKey] = findEntry("POST /api/v1/plan {");
const real = bundleJson(planKey) as Plan;
const first = real.plan.changes.find((c) => c.kind === "swap") as Record<string, unknown>;
const FIRST_SAVINGS = first.savings as number;
const SECOND_SAVINGS = 50_000;
const BASELINE = real.plan.baseline_total;
const rp = (n: number) => formatRupiah(rupiahFromApi(n));

/** Plan with three changes: the real swap, a second invented swap, and one invented replace. */
function multiChangePlan(): string {
  const second = {
    ...first,
    action_id: "swap:sayur_asam:swap_fiktif_kacang",
    recipe_id: "sayur_asam",
    rule_id: "swap_fiktif_kacang",
    savings: SECOND_SAVINGS,
  };
  const replace = {
    ...first,
    action_id: "replace:slot3",
    kind: "replace",
    recipe_id: null,
    rule_id: null,
    from_commodity: null,
    to_commodity: null,
    savings: 30_000,
    slot_index: 3,
    replacement_recipe_id: "sayur_lodeh",
    description_id: "Ganti slot 3: Sayur Asam → Sayur Lodeh",
    description_en: "Replace slot 3: Sayur Asam → Sayur Lodeh",
  };
  const all = [first, second, replace];
  const savings = all.reduce((sum, c) => sum + (c.savings as number), 0);
  return JSON.stringify({
    ...real,
    plan: { ...real.plan, changes: all, total_savings: savings, total: BASELINE - savings },
  });
}

function useMultiChangePlan() {
  configureApi({
    fetch: liveFetch((key) => (key.startsWith("POST /api/v1/plan {") ? jsonResponse(multiChangePlan()) : undefined)),
    offlineOnly: false,
  });
  profileStore.set(demoProfile());
}

describe("C03 active plan (red)", () => {
  it("Case A: viewing a suggestion without accepting leaves plan total and decisions unchanged", async () => {
    useMultiChangePlan();
    const before = JSON.stringify(swapsStore.get());
    renderApp("/app/rencana");
    const total = await screen.findByTestId("rencana-total");
    expect(total).toHaveTextContent(rp(BASELINE));
    expect(await screen.findByTestId("suggestion-text")).toBeInTheDocument();
    expect(JSON.stringify(swapsStore.get())).toBe(before);
    expect(swapsStore.get().accepted).toEqual([]);
  });

  it("Case B: after accepting one of several swaps the total equals the accepted subset", async () => {
    useMultiChangePlan();
    renderApp("/app/rencana");
    await screen.findByTestId("suggestion-text");
    await userEvent.click(await screen.findByRole("button", { name: "Terima perubahan" }));
    // Only the first swap is accepted; the others stay suggestions.
    expect(swapsStore.get().accepted).toHaveLength(1);
    const expected = BASELINE - FIRST_SAVINGS;
    expect(await screen.findByTestId("rencana-total")).toHaveTextContent(rp(expected));
  });
});
