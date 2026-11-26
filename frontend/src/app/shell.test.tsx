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
    renderApp("/app");
    expect(await screen.findByRole("button", { name: "Pakai keluarga demo" })).toBeInTheDocument();
  });

  it("serves the landing page at / in English", async () => {
    renderApp("/");
    expect(await screen.findByRole("heading", { name: "Downgrade the bill, not your life." })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
  });

  it("sends unknown routes outside /app to the landing page", async () => {
    renderApp("/nope");
    expect(await screen.findByRole("link", { name: "Open the app" })).toHaveAttribute("href", "/app");
  });

  it("falls back to Bulan ini for unknown routes under /app", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/tidak-ada");
    expect(await screen.findByTestId("dish-telur_balado")).toBeInTheDocument();
  });

  it("shows the four floating tabs with the active one in white", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app");
    const nav = await screen.findByRole("navigation", { name: "Navigasi utama" });
    const links = Array.from(nav.querySelectorAll("a"));
    expect(links.map((a) => a.textContent)).toEqual(["Dapur", "Pasar", "Uang", "Tunda"]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/app", "/app/pasar", "/app/dompet", "/app/tunda"]);
    expect(links[0]).toHaveClass("bg-white");
    expect(links[1]).not.toHaveClass("bg-white");
    expect(screen.queryByTestId("offline-banner")).toBeNull();
  });

  it("shows the offline indicator with the pinned snapshot", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    profileStore.set(demoProfile());
    renderApp("/app");
    const banner = await screen.findByTestId("offline-banner");
    expect(banner).toHaveTextContent("Mode demo offline");
    expect(await screen.findByText(new RegExp(bundleIndex.price_snapshot_now))).toBeInTheDocument();
  });

  it("switches language", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/pengaturan");
    await userEvent.click(await screen.findByRole("button", { name: "Ganti bahasa ke English" }));
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeInTheDocument();
  });

  it("reset clears the profile after confirmation", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/pengaturan");
    await userEvent.click(await screen.findByRole("button", { name: "Hapus data di HP ini" }));
    await userEvent.click(screen.getByRole("button", { name: "Ya, hapus" }));
    expect(profileStore.get()).toBeNull();
    expect(await screen.findByRole("button", { name: "Pakai keluarga demo" })).toBeInTheDocument();
  });
});
