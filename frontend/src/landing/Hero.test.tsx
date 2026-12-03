import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";

import { configureApi } from "../lib/api";
import { DEMO_KEYS, demoProfileStore, isDemoActiveStore } from "../state/demoSlot";
import { profileStore } from "../state/profile";
import { demoProfile, liveFetch } from "../test/bundle";
import { renderApp } from "../test/render";
import { Hero } from "./Hero";

function renderHero() {
  return render(
    <MemoryRouter>
      <Hero />
    </MemoryRouter>,
  );
}

describe("Hero (polish-v2 8.1)", () => {
  it("shows the headline, subheadline and both CTAs", () => {
    renderHero();
    expect(screen.getByRole("heading", { level: 1, name: "Make your family's money enough." })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Cukup is a money check-up and home assistant: it finds where the month leaks — food prices, impulse buys, things you no longer use — and fixes it at home.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByTestId("hero-tagline")).toHaveTextContent("Downgrade the bill, not your life.");
    expect(screen.getByRole("button", { name: "Try the demo family" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See how it works" })).toHaveAttribute("href", "#steps");
  });

  it("is English only and has no Indonesian copy", () => {
    const { container } = renderHero();
    expect(container.textContent ?? "").not.toMatch(/\b(harga|keluarga|belanja|dapur|rencana)\b/i);
  });

  it("keeps the hero compact so it fits above the fold at 1440x900", () => {
    const { container } = renderHero();
    const hero = container.querySelector("[data-testid='hero']") as HTMLElement;
    expect(hero.className).not.toMatch(/min-h-(screen|\[)/);
    expect(hero.className).not.toMatch(/\bh-screen\b/);
  });
});

describe("Hero CTAs (polish-v2 8.6)", () => {
  beforeEach(() => {
    localStorage.clear();
    isDemoActiveStore.set(false);
    demoProfileStore.set(null);
  });

  it("opens the app with the demo in the Demo_Slot and leaves the Personal_Profile untouched", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set({ ...demoProfile(), foodBudget: 1_234_567 });
    const before = localStorage.getItem("cukup.profile.v1");
    expect(before).not.toBeNull();

    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: "Try the demo family" }));

    expect(await screen.findByTestId("demo-badge", {}, { timeout: 1000 })).toHaveTextContent("Contoh fiktif");
    expect(isDemoActiveStore.get()).toBe(true);
    expect(localStorage.getItem(DEMO_KEYS.profile)).not.toBeNull();
    expect(localStorage.getItem("cukup.profile.v1")).toBe(before);
  });

  it("shows an error and stays on the landing when the demo household cannot load", async () => {
    configureApi({ fetch: () => Promise.reject(new Error("offline")), offlineOnly: false });
    renderApp("/");
    await userEvent.click(await screen.findByRole("button", { name: "Try the demo family" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("could not be opened");
    expect(isDemoActiveStore.get()).toBe(false);
    expect(screen.getByRole("heading", { level: 1, name: "Make your family's money enough." })).toBeInTheDocument();
  });

  it("points 'See how it works' at the existing steps line", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    const { container } = renderApp("/");
    const link = await screen.findByRole("link", { name: "See how it works" });
    const target = container.querySelector(link.getAttribute("href") as string);
    expect(target).not.toBeNull();
    expect(target?.textContent).toContain("Understand \u2192 Choose \u2192 Shop");
  });
});
