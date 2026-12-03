/**
 * polish-v2 task 1.2: red regression test for C01 (money card values).
 *
 * Cooking_Budget_Balance (POST /budget/impact) and Household_Balance (POST /dompet/breathing-room)
 * are different numbers. Today Bulan ini renders the household value under the cooking-budget label
 * "Amplop lauk & sayur" and never calls /budget/impact, so this test fails until task 2.7.
 *
 * Fictional fixture: cooking budget remaining Rp 111.111, household remaining Rp 5.000.000.
 *
 * Requirements: 2.1, 2.2, 2.3, 2.4, 2.11, 2.12
 */

import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { configureApi } from "../../lib/api";
import { profileStore } from "../../state/profile";
import { bundleJson, demoProfile, findEntry, jsonResponse, liveFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";

const COOKING_REMAINING = 111_111;
const HOUSEHOLD_REMAINING = 5_000_000;

const [roomKey] = findEntry("POST /api/v1/dompet/breathing-room ");
const roomRaw = bundleJson(roomKey) as { currency: string; breathing_room: Record<string, unknown> };

const roomBody = JSON.stringify({
  ...roomRaw,
  metric: "household_balance",
  breathing_room: { ...roomRaw.breathing_room, remaining: HOUSEHOLD_REMAINING, over_by: 0 },
});

const impactBody = JSON.stringify({
  currency: "IDR",
  metric: "cooking_budget_balance",
  impact: {
    plan_total: 1_188_889,
    food_envelope: 1_300_000,
    remaining: COOKING_REMAINING,
    over_by: 0,
  },
});

function mockedFetch() {
  return liveFetch((key) => {
    if (key.startsWith("POST /api/v1/dompet/breathing-room ")) return jsonResponse(roomBody);
    if (key.startsWith("POST /api/v1/budget/impact ")) return jsonResponse(impactBody);
    return undefined;
  });
}

describe("C01: Bulan ini money cards", () => {
  beforeEach(() => {
    configureApi({ fetch: mockedFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
  });

  // buku-resep batch B: the two money cards moved from Bulan ini (now the dark monthly-estimate card,
  // HargaTukarV2) to Uang, which renders the same CookingBudgetCard and HouseholdCard. Same assertions.
  it("shows different values under different labels for the cooking budget and the household", async () => {
    renderApp("/app/dompet");

    const cookingLabel = await screen.findByText("Amplop lauk & sayur");
    const householdLabel = await screen.findByText("Sisa setelah pos yang dicatat");
    expect(cookingLabel).not.toBe(householdLabel);

    const cookingCard = cookingLabel.parentElement as HTMLElement;
    const householdCard = householdLabel.parentElement as HTMLElement;
    expect(cookingCard).not.toBe(householdCard);

    // Cooking-budget card carries the /budget/impact value, never the household value.
    expect(cookingCard).toHaveTextContent("Rp 111.111");
    expect(cookingCard).not.toHaveTextContent("Rp 5.000.000");

    // Household card carries the /dompet/breathing-room value, never the cooking-budget value.
    expect(householdCard).toHaveTextContent("Rp 5.000.000");
    expect(householdCard).not.toHaveTextContent("Rp 111.111");
  });
});
