/**
 * polish-v2 task 1.3, finding C03 Case C (Requirements 3.11, 3.15): the Dompet screen must not show
 * planner slot wording such as "Ganti slot 3". Fictional fixture: the real plan plus one invented
 * "replace" change whose description comes from the planner.
 */

import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { configureApi } from "../../lib/api";
import { profileStore } from "../../state/profile";
import { bundleJson, demoProfile, findEntry, jsonResponse, liveFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";

type Plan = { plan: { changes: Record<string, unknown>[]; total: number; total_savings: number } };

const [planKey] = findEntry("POST /api/v1/plan {");
const real = bundleJson(planKey) as Plan;

describe("C03 Dompet (red)", () => {
  it("Case C: shows no entry matching 'Ganti slot' followed by a number", async () => {
    const swap = real.plan.changes[0]!;
    const replace = {
      ...swap,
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
    const body = JSON.stringify({
      ...real,
      plan: { ...real.plan, changes: [swap, replace], total_savings: (swap.savings as number) + 30_000 },
    });
    configureApi({
      fetch: liveFetch((key) => (key.startsWith("POST /api/v1/plan {") ? jsonResponse(body) : undefined)),
      offlineOnly: false,
    });
    profileStore.set(demoProfile());
    renderApp("/app/dompet");
    await screen.findByTestId("dompet-breakdown");
    expect(document.body.textContent ?? "").not.toMatch(/Ganti slot\s*\d+/);
  });
});
