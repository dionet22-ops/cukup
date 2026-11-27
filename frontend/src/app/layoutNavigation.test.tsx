/** polish-v2 task 6.10: layout and navigation regression tests (R6.11, R7.10, R5.8, R12.6, R12.11). */

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ISLAND_MAX_CHARS, Island } from "../components/bento/Island";
import { TabBar } from "../components/bento/TabBar";
import * as icons from "../components/icons";
import { configureApi } from "../lib/api";
import { profileStore } from "../state/profile";
import { demoProfile, liveFetch } from "../test/bundle";
import { renderApp } from "../test/render";

describe("layout and navigation (polish-v2 6.10)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("R7.10: Settings uses the gear icon and no sun icon exists", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app");
    const settings = await screen.findByRole("link", { name: "Pengaturan" });
    const svg = settings.querySelector("svg");
    expect(svg).not.toBeNull();

    const gear = render(<icons.IconGear />);
    expect(svg?.innerHTML).toBe(gear.container.querySelector("svg")?.innerHTML);

    const sunLike = Object.keys(icons).filter((name) => /sun|brightness|light/i.test(name));
    expect(sunLike).toEqual([]);
  });

  it("R6.11: bottom tabs are Dapur, Pasar, Uang, Tunda in that order", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app");
    const nav = await screen.findByRole("navigation", { name: "Navigasi utama" });
    const labels = Array.from(nav.querySelectorAll("a")).map((a) => a.textContent);
    expect(labels).toEqual(["Dapur", "Pasar", "Uang", "Tunda"]);
  });

  it("R5.8: bottom navigation pads by the bottom safe-area inset", () => {
    render(
      <MemoryRouter>
        <TabBar tabs={[{ id: "a", to: "/a", label: "A" }]} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("navigation").className).toContain("env(safe-area-inset-bottom)");
  });

  it("R12.6: the black pill allows at most 24 characters", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(ISLAND_MAX_CHARS).toBe(24);

    const ok = "x".repeat(24);
    const { unmount } = render(<Island>{ok}</Island>);
    expect(screen.getByText(ok)).toBeInTheDocument();
    expect(warn).not.toHaveBeenCalled();
    unmount();

    render(<Island>{"x".repeat(25)}</Island>);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("R12.6: the black pill stays on one line", () => {
    const { container } = render(<Island>Status</Island>);
    expect(container.firstElementChild?.className).toContain("whitespace-nowrap");
  });

  it("R12.11: no source file references a mockup PNG", () => {
    const files = import.meta.glob("/src/**/*.{ts,tsx,css,html}", {
      query: "?raw",
      import: "default",
      eager: true,
    }) as Record<string, string>;
    const self = "/src/app/layoutNavigation.test.tsx";
    const offenders = Object.entries(files)
      .filter(([path]) => path !== self)
      .filter(([, text]) => /\.png\b/i.test(text) || /docs\/feedback/i.test(text))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });
});
