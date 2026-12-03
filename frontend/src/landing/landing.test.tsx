import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { configureApi } from "../lib/api";
import { profileStore } from "../state/profile";
import { demoProfile, liveFetch } from "../test/bundle";
import { renderApp } from "../test/render";

describe("routing", () => {
  it("renders the Landing in English at /", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    renderApp("/");

    expect(await screen.findByRole("heading", { level: 1, name: "Make your family's money enough." })).toBeInTheDocument();
    expect(screen.getByTestId("hero-tagline")).toHaveTextContent("Downgrade the bill, not your life.");
    expect(document.documentElement.lang).toBe("en");
  });

  it("renders the Shell at /app", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app");

    expect(await screen.findByRole("navigation", { name: "Navigasi utama" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Make your family's money enough." })).toBeNull();
  });

  it("links 'Open the app' to /app", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    renderApp("/");

    expect(await screen.findByRole("link", { name: "Open the app" })).toHaveAttribute("href", "/app");
  });

  it("has exactly one h1 and mounts the hero, the four cards and the steps line", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    renderApp("/");
    await screen.findByRole("heading", { level: 1, name: "Make your family's money enough." });

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByTestId("hero")).toBeInTheDocument();
    expect(within(screen.getByTestId("bento-cards")).getAllByRole("article")).toHaveLength(4);
    expect(screen.getByTestId("steps-line")).toBeInTheDocument();
  });

  it("declares /app as the manifest start_url", () => {
    const manifest = JSON.parse(readFileSync(resolve(process.cwd(), "public/manifest.webmanifest"), "utf8")) as {
      start_url: string;
    };
    expect(manifest.start_url).toBe("/app");
  });

  it("keeps the manifest description in line with the hero and names no domain", () => {
    const raw = readFileSync(resolve(process.cwd(), "public/manifest.webmanifest"), "utf8");
    const manifest = JSON.parse(raw) as { description: string };
    expect(manifest.description).toContain("Make your family's money enough.");
    expect(manifest.description).toContain("Downgrade the bill, not your life.");
    expect(raw).not.toMatch(/https?:\/\/|www\.|\.(com|id|app|co)\b/i);
  });
});

describe("landing content", () => {
  it("shows ten tiles, six why points, eleven micro-app tiles and the fictional-household footer", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    const { container } = renderApp("/");
    await screen.findByRole("heading", { level: 1, name: "Make your family's money enough." });

    const overview = container.querySelector("#overview") as HTMLElement;
    expect(overview.querySelectorAll(".rounded-tile")).toHaveLength(10);
    // Super app story: no Market Radar, Dompet, Tunda-hours or PWA claim tiles.
    for (const old of ["Market Radar", "Dompet", "Install on your phone", "PWA"]) {
      expect(overview.textContent ?? "").not.toContain(old);
    }
    expect(overview.textContent ?? "").toContain("Coming soon");

    const why = container.querySelector("#why") as HTMLElement;
    expect(within(why).getAllByRole("listitem")).toHaveLength(6);

    const apps = container.querySelector("#apps") as HTMLElement;
    expect(within(apps).getAllByRole("article")).toHaveLength(11);
    expect(within(apps).getAllByText("Live in the demo")).toHaveLength(4);
    expect(within(apps).getAllByText("Coming next")).toHaveLength(7);

    expect(within(container.querySelector("footer") as HTMLElement).getByText("Demo household is fictional.")).toBeInTheDocument();
  });
});
