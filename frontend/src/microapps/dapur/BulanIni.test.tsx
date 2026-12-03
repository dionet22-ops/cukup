import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { configureApi } from "../../lib/api";
import { formatBps, formatRupiah } from "../../lib/format";
import { rankingResponse } from "../../lib/schemas";
import { profileStore } from "../../state/profile";
import { swapsStore } from "../../state/swaps";
import { bundleJson, demoProfile, favoritesRankingKey, jsonResponse, liveFetch, offlineFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";

const rankingKey = favoritesRankingKey();
const rankingRaw = bundleJson(rankingKey) as Record<string, unknown>;
const ranking = rankingResponse.parse(rankingRaw);

describe("Bulan ini", () => {
  it("shows dishes in engine order with engine numbers", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/bulan-ini");
    await screen.findByTestId("dish-telur_balado");

    const rows = screen.getAllByTestId(/^dish-/);
    expect(rows.map((r) => r.dataset.testid)).toEqual(ranking.ranked.map((d) => `dish-${d.recipe_id}`));

    for (const dish of ranking.ranked) {
      const row = within(screen.getByTestId(`dish-${dish.recipe_id}`));
      expect(row.getByText(formatRupiah(dish.cost_now))).toBeInTheDocument();
      expect(row.getByText(formatRupiah(dish.delta_rupiah, "magnitude"))).toBeInTheDocument();
      if (dish.delta_bps) expect(row.getByText(formatBps(dish.delta_bps, "id", "magnitude"))).toBeInTheDocument();
    }

    // Cross-check with the pinned engine golden values (cukup-engine task 16).
    const telur = within(screen.getByTestId("dish-telur_balado"));
    expect(telur.getByText("Rp 14.821")).toBeInTheDocument();
    expect(telur.getByText("naik")).toBeInTheDocument();
    expect(telur.getByText("6,08%")).toBeInTheDocument();
    expect(within(screen.getByTestId("dish-ayam_goreng_bumbu_kuning")).getByText("turun")).toBeInTheDocument();

    expect(screen.getByText("dihitung Cukup")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Biaya menu bulan ini" })).toBeInTheDocument();
    expect(screen.queryByTestId("audit-footer")).toBeNull();
    expect(document.body).not.toHaveTextContent(ranking.price_snapshot_id);
    expect(document.body).not.toHaveTextContent(ranking.price_snapshot_id_prev);
    expect(screen.getByText("November 2026 • dibanding Oktober 2026")).toBeInTheDocument();
  });

  it("renders the bento tiles from engine responses and links them", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/bulan-ini");
    expect(await screen.findByTestId("bulan-rise")).toHaveTextContent(/Rp /);
    expect(await screen.findByText(/dibanding Oktober 2026/)).toBeInTheDocument();
    expect(await screen.findByTestId("bulan-cooks")).toHaveTextContent("×");
    expect(await screen.findByTestId("bulanini-suggestion")).toHaveTextContent("→");
    expect(screen.getByRole("link", { name: "Lihat perubahan" })).toHaveAttribute("href", "/app/rencana");
    expect(screen.getByRole("link", { name: /kali masak minggu ini/ })).toHaveAttribute("href", "/app/dapur?tab=jadwal");
    expect(screen.getByTestId("bulanini-top-drivers").children).toHaveLength(2);
  });

  it("links each dish to its detail view", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/bulan-ini");
    expect(await screen.findByRole("link", { name: "Lihat rincian Telur Balado" })).toHaveAttribute(
      "href",
      "/app/hidangan/telur_balado",
    );
  });

  it("works offline from the demo bundle", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/bulan-ini");
    expect(await screen.findByTestId("dish-telur_balado")).toBeInTheDocument();
    expect(await screen.findByTestId("offline-banner")).toBeInTheDocument();
  });

  it("lists unpriced dishes and saves the user's price", async () => {
    const withUnpriced = {
      ...rankingRaw,
      unpriced: [{ recipe_id: "tumis_kangkung", name_id: "Tumis Kangkung", name_en: "Stir-fried Water Spinach", commodity_ids: ["kecap_manis"] }],
    };
    configureApi({
      fetch: liveFetch((key) => (key === rankingKey ? jsonResponse(JSON.stringify(withUnpriced)) : undefined)),
      offlineOnly: false,
    });
    profileStore.set(demoProfile());
    renderApp("/app/bulan-ini");
    const section = within(await screen.findByTestId("unpriced"));
    expect(section.getByText("Tumis Kangkung")).toBeInTheDocument();
    expect(await section.findByText("Belum ada harga untuk: Kecap Manis")).toBeInTheDocument();
    await userEvent.click(section.getByRole("button", { name: "Isi harga" }));
    await userEvent.type(screen.getByLabelText("Harga Kecap Manis per liter (Rp)"), "28000");
    await userEvent.click(screen.getByRole("button", { name: "Simpan harga" }));
    expect(profileStore.get()?.overrides).toEqual({ kecap_manis: 28000 });
  });

  it("does not display non-integer money", async () => {
    const rows = rankingRaw.ranked as Record<string, unknown>[];
    const broken = { ...rankingRaw, ranked: rows.map((row, i) => (i === 0 ? { ...row, cost_now: 14821.5 } : row)) };
    configureApi({
      fetch: liveFetch((key) => (key === rankingKey ? jsonResponse(JSON.stringify(broken)) : undefined)),
      offlineOnly: false,
    });
    profileStore.set(demoProfile());
    renderApp("/app/bulan-ini");
    expect(await screen.findByText("Data dari server tidak sesuai format, jadi tidak ditampilkan.")).toBeInTheDocument();
    expect(screen.queryByText("Rp 14.821")).toBeNull();
  });

  it("asks for a connection when offline data does not cover the input", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: false });
    profileStore.set({ ...demoProfile(), overrides: { kecap_manis: 28000 } });
    renderApp("/app/bulan-ini");
    expect(await screen.findByText("Perlu koneksi untuk data ini.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeInTheDocument();
  });
});

describe("Harga & tukar, restyled cards (buku-resep batch B)", () => {
  const open = async () => {
    swapsStore.set({ accepted: [], skipped: [] });
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderApp("/app/bulan-ini");
    return within(await screen.findByTestId("bulanini-suggestion"));
  };

  it("swap card: Usulan label, Engine potential, Terima then Batalkan", async () => {
    const card = await open();
    expect(card.getByText("Usulan · belum diterapkan")).toBeInTheDocument();
    expect(card.getByTestId("bulanini-potential")).toHaveTextContent("Rp 148.956");
    await userEvent.click(await card.findByRole("button", { name: "Terima" }));
    expect(swapsStore.get().accepted).toHaveLength(1);
    expect(card.getByRole("status")).toHaveTextContent("Perubahan diterapkan");
    expect(card.queryByText("Usulan · belum diterapkan")).toBeNull();
    await userEvent.click(card.getByRole("button", { name: "Batalkan" }));
    expect(swapsStore.get().accepted).toEqual([]);
    expect(card.getByRole("button", { name: "Terima" })).toBeInTheDocument();
  });

  it("swap card: Tetap keeps the current ingredient and can be restored", async () => {
    const card = await open();
    await userEvent.click(await card.findByRole("button", { name: /^Tetap / }));
    expect(swapsStore.get().skipped).toHaveLength(1);
    expect(swapsStore.get().accepted).toEqual([]);
    expect(card.getByRole("status")).toHaveTextContent("Tukar ditolak");
    await userEvent.click(card.getByRole("button", { name: "Batalkan" }));
    expect(swapsStore.get().skipped).toEqual([]);
  });

  it("per-ingredient bars are layout only: the widest driver is 100 percent and no bar carries text", async () => {
    await open();
    const list = screen.getByTestId("bulanini-top-drivers");
    const bars = [...list.querySelectorAll<HTMLElement>("[style*='width']")];
    expect(bars).toHaveLength(2);
    expect(Number.parseInt(bars[0]!.style.width, 10)).toBe(100);
    for (const bar of bars) {
      expect(bar.textContent).toBe("");
      expect(Number.parseInt(bar.style.width, 10)).toBeLessThanOrEqual(100);
    }
  });

  it("dark monthly-estimate card: Engine total, budget limit and a progress bar", async () => {
    await open();
    const card = within(await screen.findByTestId("bulan-estimate"));
    expect(card.getByText("Perkiraan sebulan (menu favorit)")).toBeInTheDocument();
    expect(card.getByTestId("bulan-estimate-total")).toHaveTextContent(/Rp /);
    expect(card.getByText(/Batas anggaran masak/)).toBeInTheDocument();
    expect(card.getByRole("progressbar", { name: "Rencana terhadap amplop" })).toBeInTheDocument();
  });
});
