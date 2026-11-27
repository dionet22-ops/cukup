import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { configureApi } from "../lib/api";
import { demoProfileStore, enterDemo, isDemoActiveStore } from "../state/demoSlot";
import { profileStore } from "../state/profile";
import { demoProfile, liveFetch } from "../test/bundle";
import { renderApp } from "../test/render";
import { changedAreas, draftFromProfile } from "./onboarding/draft";

describe("Settings delete scope (polish-v2 11.8)", () => {
  it("names the personal storage and keeps everything on cancel", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/pengaturan");
    await userEvent.click(await screen.findByRole("button", { name: "Hapus data di HP ini" }));
    expect(screen.getByText(/Profil, pilihan tukar/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(profileStore.get()).not.toBeNull();
  });

  it("while the demo is active, deletes only the Demo_Slot", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    enterDemo(demoProfile());
    renderApp("/app/pengaturan");
    await userEvent.click(await screen.findByRole("button", { name: "Hapus data contoh" }));
    expect(screen.getByText(/Data contoh fiktif akan dihapus/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(demoProfileStore.get()).not.toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Hapus data contoh" }));
    await userEvent.click(screen.getByRole("button", { name: "Ya, hapus" }));
    expect(isDemoActiveStore.get()).toBe(false);
    expect(demoProfileStore.get()).toBeNull();
    expect(profileStore.get()).not.toBeNull();
  });
});

describe("changedAreas (polish-v2 11.9)", () => {
  it("is empty for an unchanged profile and lists only what changed", () => {
    const p = demoProfile();
    expect(changedAreas(p, draftFromProfile(p))).toEqual([]);
    const d = { ...draftFromProfile(p), province: "banten", adults: p.adults + 1 };
    expect(changedAreas(p, d)).toEqual(["prices", "portions"]);
  });
});
