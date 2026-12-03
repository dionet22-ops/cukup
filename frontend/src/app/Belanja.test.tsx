/** superapp-v1 task 6.1: closed Belanja page (R15.1 to R15.5). */

import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { configureApi } from "../lib/api";
import { profileStore } from "../state/profile";
import { demoProfile, liveFetch } from "../test/bundle";
import { renderApp } from "../test/render";
import { Belanja } from "./Belanja";

describe("Belanja (closed page)", () => {
  beforeEach(() => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders one h1, the explainer and a link to /app/daftar, with no network call", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(
      <MemoryRouter>
        <Belanja />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const page = screen.getByTestId("belanja-page");
    expect(page).toHaveTextContent("katalog");
    expect(page).toHaveTextContent("tidak punya kerja sama");
    const link = screen.getByRole("link", { name: "Buka daftar kebutuhan" });
    expect(link).toHaveAttribute("href", "/app/daftar");
    expect(link.className).toContain("min-h-11");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("has no price, product, cart or checkout element", () => {
    render(
      <MemoryRouter>
        <Belanja />
      </MemoryRouter>,
    );
    const page = screen.getByTestId("belanja-page");
    expect(within(page).queryByText(/Rp\s?\d/)).toBeNull();
    expect(within(page).queryAllByRole("button")).toHaveLength(0);
    expect(within(page).queryAllByRole("link")).toHaveLength(1);
    expect(page.querySelector("img, input, form")).toBeNull();
  });

  it.each([
    "/app/belanja",
    "/app/belanja/promo",
    "/app/keranjang",
    "/app/keranjang/1/detail",
    "/app/cart",
    "/app/cart/abc",
    "/app/checkout",
    "/app/checkout/bayar",
    "/app/bayar",
    "/app/bayar/sukses",
  ])("%s renders the closed page through the real routes without fetching", async (path) => {
    const fetchSpy = vi.fn(liveFetch());
    configureApi({ fetch: fetchSpy, offlineOnly: false });
    renderApp(path);
    expect(await screen.findByTestId("belanja-page")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Buka daftar kebutuhan" })).toHaveAttribute("href", "/app/daftar");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("keeps the Belanja tile on Segera and pointing to /app/belanja", async () => {
    renderApp("/app");
    const tile = await screen.findByRole("link", { name: "Belanja, segera" });
    expect(tile).toHaveAttribute("href", "/app/belanja");
  });
});
