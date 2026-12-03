/**
 * buku-resep batch B, Uang: the household card carries a proportion bar (widths are whole-percent
 * ratios of Engine integers, layout only), the envelope card links to the swaps when it is short,
 * and the two status cards are cards with an icon.
 */

import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { configureApi } from "../../lib/api";
import { profileStore } from "../../state/profile";
import { swapsStore } from "../../state/swaps";
import { demoProfile, liveFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";

beforeEach(() => {
  swapsStore.set({ accepted: [], skipped: [] });
  configureApi({ fetch: liveFetch(), offlineOnly: false });
  profileStore.set(demoProfile());
});

describe("Uang restyle", () => {
  it("draws one bar segment per recorded item, widths within 0..100 and summing to at most 100", async () => {
    renderApp("/app/dompet");
    const card = within(await screen.findByTestId("household-card"));
    const bar = await card.findByTestId("household-bar");
    const legend = card.getByRole("list", { name: "Pos yang dicatat" });
    const segments = [...bar.children] as HTMLElement[];
    expect(segments.length).toBeGreaterThanOrEqual(2);
    expect(segments).toHaveLength(within(legend).getAllByRole("listitem").length);
    const widths = segments.map((s) => Number.parseInt(s.style.width, 10));
    for (const w of widths) {
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThanOrEqual(100);
    }
    expect(widths.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(100);
    expect(bar).toHaveAccessibleName("Pembagian pemasukan");
    // The bar holds no numbers: every rupiah figure is in the legend, formatted from the Engine.
    expect(bar.textContent).toBe("");
  });

  it("shows the envelope shortfall card with a link to the swaps and the Engine potential", async () => {
    renderApp("/app/dompet");
    const card = within(await screen.findByTestId("envelope-card"));
    expect(await card.findByTestId("dompet-cooking")).toHaveTextContent(/^Kurang Rp /);
    expect(card.getByText("Perkiraan sebulan dari menu favorit melebihi amplop.")).toBeInTheDocument();
    const link = await card.findByTestId("envelope-swap-link");
    expect(link).toHaveAttribute("href", "/app/dapur?tab=harga");
    expect(link).toHaveTextContent("Lihat tukar pintar · potensi Rp 148.956");
  });

  it("shows the empty swap card and the on-hold card as cards that link to Tunda", async () => {
    renderApp("/app/dompet");
    expect(await screen.findByTestId("dompet-hero")).toHaveTextContent("Belum ada tukar yang diterima.");
    expect(screen.queryByTestId("dompet-dish")).toBeNull();
    const deferred = await screen.findByTestId("uang-deferred");
    expect(deferred).toHaveAttribute("href", "/app/tunda");
    expect(deferred).toHaveTextContent("Barang yang sedang ditunda");
    expect(deferred).toHaveTextContent("Tidak dihitung sebagai tabungan.");
  });
});
