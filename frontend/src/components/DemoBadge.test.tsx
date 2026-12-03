import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { configureApi } from "../lib/api";
import { enterDemo, isDemoActiveStore } from "../state/demoSlot";
import { profileStore } from "../state/profile";
import { demoProfile, liveFetch } from "../test/bundle";
import { renderApp } from "../test/render";

describe("DemoBadge", () => {
  it("is hidden outside the demo", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app");
    await screen.findByRole("navigation", { name: "Navigasi utama" });
    expect(screen.queryByTestId("demo-badge")).toBeNull();
  });

  it("shows the badge in the demo and exit returns to onboarding without a personal profile", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(null);
    enterDemo(demoProfile());
    renderApp("/app");
    expect(await screen.findByTestId("demo-badge")).toHaveTextContent("Contoh fiktif");
    await userEvent.click(screen.getByRole("button", { name: /Keluar dari keluarga demo/ }));
    expect(isDemoActiveStore.get()).toBe(false);
    expect(await screen.findByRole("button", { name: "Pakai keluarga demo" })).toBeInTheDocument();
    expect(screen.queryByTestId("demo-badge")).toBeNull();
  });
});
