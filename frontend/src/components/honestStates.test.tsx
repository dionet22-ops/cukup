/** polish-v2 task 7.13: honest states (Requirements 13.1 to 13.5, 13.9). */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { dictionaries } from "../i18n";
import { findBannedWords, findFormalAddress } from "../i18n/banned";
import { configureApi, getRecipes, HttpError, OfflineMiss, TimeoutApiError } from "../lib/api";
import { offlineStore } from "../state/offline";
import { profileStore } from "../state/profile";
import { demoProfile, jsonResponse } from "../test/bundle";
import { renderApp } from "../test/render";
import { ErrorState } from "./layout";
import { SourceScope } from "./SourceScope";

const never = () => new Promise<Response>(() => {});

describe("request timeout (13.2)", () => {
  it("rejects with TimeoutApiError when the request does not complete in time", async () => {
    configureApi({ fetch: never, offlineOnly: false, timeoutMs: 30 });
    await expect(getRecipes()).rejects.toBeInstanceOf(TimeoutApiError);
  });

  it("keeps HTTP errors as HttpError", async () => {
    configureApi({ fetch: async () => jsonResponse("{}", 500), offlineOnly: false });
    await expect(getRecipes()).rejects.toBeInstanceOf(HttpError);
  });
});

describe("ErrorState (13.2, 13.3, 13.5)", () => {
  it("timeout shows an error with a retry action that calls onRetry", () => {
    let retries = 0;
    render(<ErrorState error={new TimeoutApiError("x")} onRetry={() => (retries += 1)} />);
    expect(screen.getByRole("alert")).toHaveTextContent("10 detik");
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(retries).toBe(1);
  });

  it("offline without cache shows a connection message and no money value", () => {
    render(<ErrorState error={new OfflineMiss("k")} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/perlu koneksi/i);
    expect(screen.queryByText(/Rp/)).toBeNull();
  });
});

describe("offline indicator on cached values (13.4)", () => {
  it("shows the price period and an offline indicator only while offline", () => {
    const { rerender } = render(<SourceScope scope="banten" period="2026-10" />);
    expect(screen.queryByTestId("source-scope-offline")).toBeNull();
    offlineStore.set(true);
    rerender(<SourceScope scope="banten" period="2026-10" />);
    expect(screen.getByTestId("source-scope-offline")).toHaveTextContent("Offline");
    expect(screen.getByTestId("source-scope-offline")).toHaveTextContent("Oktober 2026");
  });
});

describe("screens (13.1, 13.2, 13.5)", () => {
  it("loading shows an indicator and no placeholder money", async () => {
    configureApi({ fetch: never, offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/pasar");
    expect((await screen.findAllByRole("status")).length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toMatch(/Rp\s?(0|-)/);
  });

  it("a failed request shows an error with retry and no money value", async () => {
    configureApi({ fetch: async () => jsonResponse("{}", 500), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/pasar");
    expect(await screen.findByRole("button", { name: "Coba lagi" })).toBeInTheDocument();
    expect(screen.queryByTestId("mover-price")).toBeNull();
  });

  it("offline without a cache shows the connection message and no money", async () => {
    configureApi({
      fetch: async () => {
        throw new TypeError("offline");
      },
      offlineOnly: false,
    });
    profileStore.set(demoProfile());
    renderApp("/app/pasar");
    const alert = await waitFor(() => screen.getByRole("alert"), { timeout: 1000 });
    expect(alert).toHaveTextContent(/koneksi/i);
    expect(screen.queryByTestId("mover-price")).toBeNull();
  });
});

describe("copy and manifest", () => {
  it("new keys exist in both languages, use no banned words", () => {
    const keys = ["error.timeout", "error.loadFailed", "offline.cachedValue", "error.offline"];
    for (const dict of Object.values(dictionaries)) {
      for (const key of keys) {
        const value = dict[key];
        expect(value).toBeTruthy();
        expect(findBannedWords(value!)).toEqual([]);
      }
    }
    expect(dictionaries.id["error.timeout"]).toMatch(/Isianmu/);
    expect(findFormalAddress(dictionaries.id["error.timeout"]!)).toEqual([]);
  });

  it("the web manifest stays valid", () => {
    const manifest = JSON.parse(readFileSync(resolve(__dirname, "../../public/manifest.webmanifest"), "utf8"));
    expect(manifest.name).toBe("Cukup");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBeTruthy();
    const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
  });
});
