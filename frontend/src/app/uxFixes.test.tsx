/**
 * UX batch before the demo video (docs/handoff/2026-12-01_UX_FIXES.md): one demo bar (item 3),
 * the Daftar link back to Dapur (item 5) and one triangle per driver value (item 6).
 * Copy, layout and navigation only; no money logic.
 */

import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { configureApi } from "../lib/api";
import { enterDemo, exitDemo } from "../state/demoSlot";
import { profileStore } from "../state/profile";
import { demoProfile, liveFetch, offlineFetch } from "../test/bundle";
import { renderApp } from "../test/render";

afterEach(() => {
  exitDemo();
  profileStore.set(null);
});

describe("one compact demo bar (item 3)", () => {
  it("merges the demo badge and the offline note into one bar with a 44 px exit button", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    profileStore.set(null);
    enterDemo(demoProfile());
    renderApp("/app");
    const bar = await screen.findByTestId("demo-badge");
    expect(bar).toHaveTextContent("Contoh fiktif · data demo offline");
    expect(screen.queryByTestId("offline-banner")).toBeNull();
    const exit = within(bar).getByRole("button", { name: /Keluar dari keluarga demo/ });
    expect(exit).toHaveTextContent(/^Keluar$/);
    expect(exit.className).toContain("min-h-11");
    expect(bar.className).toContain("max-h-[52px]");
  });

  it("keeps the offline banner for a personal profile", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    profileStore.set(demoProfile());
    renderApp("/app");
    expect(await screen.findByTestId("offline-banner")).toBeInTheDocument();
    expect(screen.queryByTestId("demo-badge")).toBeNull();
  });
});

describe("Daftar header link (item 5)", () => {
  it("links to Dapur to change the schedule", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/daftar");
    expect(await screen.findByRole("link", { name: "Ubah jadwal di Dapur" })).toHaveAttribute("href", "/app/dapur?tab=jadwal");
  });
});

describe("one triangle per driver value (item 6)", () => {
  it("shows no arrow icon next to the signed driver values", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/bulan-ini");
    const list = await screen.findByTestId("bulanini-top-drivers");
    for (const row of Array.from(list.querySelectorAll("li"))) {
      expect(row.querySelector("svg")).toBeNull();
      expect(row.textContent?.match(/[\u25B2\u25BC\u2191\u2193]/g) ?? []).toHaveLength(1);
    }
  });
});
