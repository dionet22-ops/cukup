import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { configureApi } from "../../lib/api";
import { formatBps, formatRupiah } from "../../lib/format";
import { rankingResponse } from "../../lib/schemas";
import { profileStore } from "../../state/profile";
import { bundleJson, demoProfile, findEntry, jsonResponse, liveFetch, offlineFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";

const [rankingKey] = findEntry("POST /api/v1/dishes/ranking ");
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
    expect(screen.getByRole("link", { name: /kali masak minggu ini/ })).toHaveAttribute("href", "/app/minggu");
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
