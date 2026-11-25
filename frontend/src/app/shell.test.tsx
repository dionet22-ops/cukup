import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { configureApi } from "../lib/api";
import { profileStore } from "../state/profile";
import { bundleIndex, demoProfile, liveFetch, offlineFetch } from "../test/bundle";
import { renderApp } from "../test/render";

describe("app shell", () => {
  it("sends a new user to onboarding", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    renderApp("/");
    expect(await screen.findByRole("button", { name: "Pakai keluarga demo" })).toBeInTheDocument();
  });

  it("shows five bottom navigation items with a profile", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/");
    const nav = await screen.findByRole("navigation", { name: "Navigasi utama" });
    expect(nav.querySelectorAll("a")).toHaveLength(5);
    expect(screen.queryByTestId("offline-banner")).toBeNull();
  });

  it("shows the offline indicator with the pinned snapshot", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    profileStore.set(demoProfile());
    renderApp("/");
    const banner = await screen.findByTestId("offline-banner");
    expect(banner).toHaveTextContent("Mode demo offline");
    expect(await screen.findByText(new RegExp(bundleIndex.price_snapshot_now))).toBeInTheDocument();
  });

  it("switches language", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/pengaturan");
    await userEvent.click(await screen.findByRole("button", { name: "Ganti bahasa ke English" }));
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeInTheDocument();
  });

  it("reset clears the profile after confirmation", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/pengaturan");
    await userEvent.click(await screen.findByRole("button", { name: "Hapus data di HP ini" }));
    await userEvent.click(screen.getByRole("button", { name: "Ya, hapus" }));
    expect(profileStore.get()).toBeNull();
    expect(await screen.findByRole("button", { name: "Pakai keluarga demo" })).toBeInTheDocument();
  });
});
