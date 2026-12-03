/**
 * polish-v2 task 7.14, Requirements 13.6, 13.7, 13.8: Tunda empty state, missing income, wait end date.
 */

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { dictionaries } from "../../i18n";
import { configureApi } from "../../lib/api";
import { waitEndDate } from "../../lib/coolingOff";
import { languageStore } from "../../state/language";
import { profileStore, type Profile } from "../../state/profile";
import { wishlistStore } from "../../state/wishlist";
import { demoProfile, liveFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";

function setup(profile: Profile) {
  languageStore.set("id");
  configureApi({ fetch: liveFetch(), offlineOnly: false });
  profileStore.set(profile);
}

describe("waitEndDate", () => {
  it("is the creation date plus 7 days, across a month boundary", () => {
    expect(waitEndDate(new Date(2026, 10, 26, 10).toISOString())).toBe("2026-12-03");
  });
  it("is empty for an invalid date", () => {
    expect(waitEndDate("nope")).toBe("");
  });
});

describe("Tunda screen", () => {
  it("13.6: empty state explains the 7-day benefit and adds no example item", async () => {
    setup(demoProfile());
    wishlistStore.set([]);
    renderApp("/app/tunda");
    expect(await screen.findByText(dictionaries.id["tunda.empty"]!)).toBeInTheDocument();
    expect(dictionaries.id["tunda.empty"]).toMatch(/7 hari/);
    expect(dictionaries.en["tunda.empty"]).toMatch(/7 days/);
    expect(screen.queryAllByRole("heading", { level: 3 })).toHaveLength(0);
    expect(wishlistStore.get()).toEqual([]);
  });

  it("13.7: income 0 shows 'belum tersedia' and no hours figure", async () => {
    setup({ ...demoProfile(), income: { low: 0, high: 0 } } as Profile);
    wishlistStore.set([{ id: "a", name: "Kereta bayi", price: 3500000, createdAt: new Date().toISOString() }]);
    renderApp("/app/tunda");
    const item = (await screen.findByRole("heading", { name: "Kereta bayi" })).closest("div")?.parentElement as HTMLElement;
    expect(within(item).getByTestId("tunda-unavailable")).toHaveTextContent("belum tersedia");
    expect(within(item).queryByText(/jam kerja/)).not.toBeInTheDocument();
    expect(within(item).queryByText(/^0$/)).not.toBeInTheDocument();
  });

  it("13.7: missing income shows 'belum tersedia'", async () => {
    const noIncome: Partial<Profile> = { ...demoProfile() };
    delete noIncome.income;
    setup(noIncome as Profile);
    wishlistStore.set([{ id: "a", name: "Kereta bayi", price: 3500000, createdAt: new Date().toISOString() }]);
    renderApp("/app/tunda");
    expect(await screen.findByTestId("tunda-unavailable")).toBeInTheDocument();
  });

  it("14.2: saves an item with an empty link, status cooling, no productLink", async () => {
    setup(demoProfile());
    wishlistStore.set([]);
    renderApp("/app/tunda");
    await userEvent.type(await screen.findByLabelText("Nama barang"), "Panci");
    await userEvent.type(screen.getByLabelText("Harga (Rp)"), "250000");
    await userEvent.click(screen.getByRole("button", { name: "Tambah" }));
    const stored = wishlistStore.get();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ name: "Panci", price: 250000, status: "cooling" });
    expect(stored[0]).not.toHaveProperty("productLink");
  });

  it("14.3: saves a valid https link", async () => {
    setup(demoProfile());
    wishlistStore.set([]);
    renderApp("/app/tunda");
    await userEvent.type(await screen.findByLabelText("Nama barang"), "Panci");
    await userEvent.type(screen.getByLabelText("Harga (Rp)"), "250000");
    await userEvent.type(screen.getByLabelText(dictionaries.id["tunda.link"]!), " https://shop.example/panci ");
    await userEvent.click(screen.getByRole("button", { name: "Tambah" }));
    expect(wishlistStore.get()[0]?.productLink).toBe("https://shop.example/panci");
  });

  it.each([
    ["javascript:alert(1)", "tunda.linkError.scheme"],
    ["toko.example/panci", "tunda.linkError.invalid"],
  ])("14.3, 14.4: link %s shows an inline error and keeps every input", async (link, key) => {
    setup(demoProfile());
    wishlistStore.set([]);
    renderApp("/app/tunda");
    const nameInput = await screen.findByLabelText("Nama barang");
    const priceInput = screen.getByLabelText("Harga (Rp)");
    const linkInput = screen.getByLabelText(dictionaries.id["tunda.link"]!);
    await userEvent.type(nameInput, "Panci");
    await userEvent.type(priceInput, "250000");
    await userEvent.type(linkInput, link);
    await userEvent.click(screen.getByRole("button", { name: "Tambah" }));
    const error = screen.getByTestId("tunda-link-error");
    expect(error).toHaveTextContent(dictionaries.id[key]!);
    expect(linkInput).toHaveAttribute("aria-invalid", "true");
    expect(linkInput).toHaveAttribute("aria-describedby", error.id);
    expect(nameInput).toHaveValue("Panci");
    expect(priceInput).toHaveValue("250000");
    expect(linkInput).toHaveValue(link);
    expect(wishlistStore.get()).toEqual([]);
  });

  it("buku-resep B: status counters, a progress bar while waiting and the three choices when ready", async () => {
    const DAY = 86_400_000;
    setup(demoProfile());
    wishlistStore.set([
      { id: "a", name: "Rice cooker", price: 450000, createdAt: new Date().toISOString(), status: "cooling" },
      { id: "b", name: "Sepatu sekolah", price: 300000, createdAt: new Date(Date.now() - 8 * DAY).toISOString(), status: "cooling" },
      { id: "c", name: "Kipas angin", price: 200000, createdAt: new Date().toISOString(), status: "dropped" },
    ]);
    renderApp("/app/tunda");
    expect(await screen.findByTestId("tunda-stat-waiting")).toHaveTextContent(/^1\s*menunggu$/);
    expect(screen.getByTestId("tunda-stat-ready")).toHaveTextContent(/^1\s*siap diputuskan$/);
    expect(screen.getByTestId("tunda-stat-dropped")).toHaveTextContent(/^1\s*tidak jadi$/);

    const waiting = within(screen.getByRole("heading", { level: 3, name: "Rice cooker" }).closest("section") as HTMLElement);
    expect(waiting.getByTestId("tunda-status")).toHaveTextContent("Masa tunggu");
    expect(waiting.getByRole("progressbar", { name: "Masa tunggu 7 hari" })).toHaveAttribute("aria-valuenow", "0");
    expect(waiting.queryByRole("button", { name: "Tetap rencanakan" })).toBeNull();

    const ready = within(screen.getByRole("heading", { level: 3, name: "Sepatu sekolah" }).closest("section") as HTMLElement);
    expect(ready.getByTestId("tunda-status")).toHaveTextContent("Siap dipertimbangkan");
    expect(ready.queryByRole("progressbar")).toBeNull();
    for (const label of ["Tetap rencanakan", "Tunda lagi", "Tidak jadi"]) {
      expect(ready.getByRole("button", { name: label })).toBeInTheDocument();
    }

    await userEvent.click(ready.getByRole("button", { name: "Tidak jadi" }));
    expect(wishlistStore.get().find((i) => i.id === "b")?.status).toBe("dropped");
    expect(screen.getByTestId("tunda-stat-ready")).toHaveTextContent(/^0\s*siap diputuskan$/);
    expect(screen.getByTestId("tunda-stat-dropped")).toHaveTextContent(/^2\s*tidak jadi$/);
  });

  it("13.8: each item shows its wait end date", async () => {
    setup(demoProfile());
    wishlistStore.set([{ id: "a", name: "Kereta bayi", price: 3500000, createdAt: new Date(2026, 10, 26, 10).toISOString() }]);
    renderApp("/app/tunda");
    expect(await screen.findByTestId("tunda-end-date")).toHaveTextContent("Selesai menunggu Kam 3 Des");
  });
});
