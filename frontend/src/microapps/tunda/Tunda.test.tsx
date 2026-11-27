/**
 * polish-v2 task 7.14, Requirements 13.6, 13.7, 13.8: Tunda empty state, missing income, wait end date.
 */

import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { dictionaries } from "../../i18n";
import { configureApi } from "../../lib/api";
import { waitEndDate } from "../../lib/coolingOff";
import { languageStore } from "../../state/language";
import { profileStore, type Profile } from "../../state/profile";
import { wishlistStore } from "../../state/wishlist";
import { demoProfile, liveFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";

function setup(profile: Profile) {
  languageStore.set("id");
  configureApi({ fetch: liveFetch(), offlineOnly: false });
  profileStore.set(profile);
}

describe("waitEndDate", () => {
  it("is the creation date plus 7 days, across a month boundary", () => {
    expect(waitEndDate(new Date(2026, 10, 26, 10).toISOString())).toBe("2026-12-03");
  });
  it("is empty for an invalid date", () => {
    expect(waitEndDate("nope")).toBe("");
  });
});

describe("Tunda screen", () => {
  it("13.6: empty state explains the 7-day benefit and adds no example item", async () => {
    setup(demoProfile());
    wishlistStore.set([]);
    renderApp("/app/tunda");
    expect(await screen.findByText(dictionaries.id["tunda.empty"]!)).toBeInTheDocument();
    expect(dictionaries.id["tunda.empty"]).toMatch(/7 hari/);
    expect(dictionaries.en["tunda.empty"]).toMatch(/7 days/);
    expect(screen.queryAllByRole("heading", { level: 3 })).toHaveLength(0);
    expect(wishlistStore.get()).toEqual([]);
  });

  it("13.7: income 0 shows 'tidak tersedia' and no hours figure", async () => {
    setup({ ...demoProfile(), income: { low: 0, high: 0 } } as Profile);
    wishlistStore.set([{ id: "a", name: "Kereta bayi", price: 3500000, createdAt: new Date().toISOString() }]);
    renderApp("/app/tunda");
    const item = (await screen.findByRole("heading", { name: "Kereta bayi" })).closest("div")?.parentElement as HTMLElement;
    expect(within(item).getByTestId("tunda-unavailable")).toHaveTextContent("tidak tersedia");
    expect(within(item).queryByText(/jam kerja/)).not.toBeInTheDocument();
    expect(within(item).queryByText(/^0$/)).not.toBeInTheDocument();
  });

  it("13.7: missing income shows 'tidak tersedia'", async () => {
    const noIncome: Partial<Profile> = { ...demoProfile() };
    delete noIncome.income;
    setup(noIncome as Profile);
    wishlistStore.set([{ id: "a", name: "Kereta bayi", price: 3500000, createdAt: new Date().toISOString() }]);
    renderApp("/app/tunda");
    expect(await screen.findByTestId("tunda-unavailable")).toBeInTheDocument();
  });

  it("13.8: each item shows its wait end date", async () => {
    setup(demoProfile());
    wishlistStore.set([{ id: "a", name: "Kereta bayi", price: 3500000, createdAt: new Date(2026, 10, 26, 10).toISOString() }]);
    renderApp("/app/tunda");
    expect(await screen.findByTestId("tunda-end-date")).toHaveTextContent("Selesai menunggu Kam 3 Des");
  });
});
