/**
 * superapp-v1 task 8.1 (Requirements 17.1, 17.2, 17.3): the local-only screens (Belanja, Barangku,
 * Jual & Berbagi) have an honest empty state, make no network call, and show no invented number.
 */

import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { configureApi } from "../lib/api";
import { languageStore } from "../state/language";
import { profileStore } from "../state/profile";
import { demoProfile } from "../test/bundle";
import { renderApp } from "../test/render";

let calls = 0;

beforeEach(() => {
  calls = 0;
  languageStore.set("id");
  profileStore.set(demoProfile());
  configureApi({
    offlineOnly: false,
    fetch: async () => {
      calls += 1;
      throw new TypeError("offline");
    },
  });
});

describe("local-only screens while offline", () => {
  it("Belanja explains it is closed, shows no money and makes no request", async () => {
    renderApp("/app/belanja");
    expect(await screen.findByRole("link", { name: "Buka daftar kebutuhan" })).toHaveAttribute("href", "/app/daftar");
    expect(document.body.textContent).not.toMatch(/Rp\s?\d/);
    expect(calls).toBe(0);
  });

  it("Barangku shows its empty state with the add form and makes no request", async () => {
    renderApp("/app/barangku");
    expect(await screen.findByText(/Belum ada barang/)).toBeInTheDocument();
    expect(screen.getByLabelText("Nama barang")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Rp\s?\d/);
    expect(calls).toBe(0);
  });

  it("Jual & Berbagi shows its empty state with a way forward and makes no request", async () => {
    renderApp("/app/jual");
    expect(await screen.findByText(/Belum ada barang di Barangku/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Buka Barangku" })).toHaveAttribute("href", "/app/barangku");
    expect(screen.getByText("Belum ada tawaran.")).toBeInTheDocument();
    expect(calls).toBe(0);
  });
});
