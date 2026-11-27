/** polish-v2 task 7.6: Source_Scope label, fallback statement, Pasar labels (Requirements 8.1, 8.2, 8.3, 8.9). */

import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { dictionaries } from "../i18n";
import { configureApi } from "../lib/api";
import { profileStore } from "../state/profile";
import { demoProfile, liveFetch } from "../test/bundle";
import { renderApp } from "../test/render";
import { sourceScopeText } from "./SourceScope";

describe("sourceScopeText", () => {
  it("national average shows month, year and the fallback statement (id)", () => {
    const { label, fallback } = sourceScopeText("id", "nasional", "2026-11");
    expect(label).toBe("Sumber harga: rata-rata nasional, November 2026");
    expect(fallback).toBe("Harga memakai rata-rata nasional karena data provinsi belum tersedia.");
  });

  it("national average in English", () => {
    const { label, fallback } = sourceScopeText("en", "nasional", "2026-11");
    expect(label).toContain("national average");
    expect(label).toContain("November 2026");
    expect(fallback).toContain("national average");
  });

  it("a province scope names the province and has no fallback", () => {
    const { label, fallback } = sourceScopeText("id", "banten", "2026-10");
    expect(label).toBe("Sumber harga: Banten, Oktober 2026");
    expect(fallback).toBeNull();
  });
});

describe("copy", () => {
  it("never uses 'di provinsimu' in any language", () => {
    for (const dict of Object.values(dictionaries)) {
      for (const value of Object.values(dict)) expect(value.toLowerCase()).not.toContain("di provinsimu");
    }
  });
});

describe("Pasar", () => {
  it("shows the Source_Scope and two separate labelled values per mover", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/pasar");
    const scope = await screen.findByTestId("source-scope");
    expect(scope).toHaveTextContent(/Sumber harga: .*2026/);
    expect(screen.queryByText(/di provinsimu/i)).toBeNull();

    const price = (await screen.findAllByTestId("mover-price"))[0] as HTMLElement;
    expect(within(price).getByText(/^Harga per (kg|liter|buah)$/)).toBeInTheDocument();
    const impact = screen.getAllByTestId("mover-impact")[0] as HTMLElement;
    expect(within(impact).getByText("Dampak ke biaya menu bulan ini")).toBeInTheDocument();
    if (scope.textContent?.includes("rata-rata nasional")) {
      expect(screen.getByTestId("source-scope-fallback")).toBeInTheDocument();
    }
  });
});
