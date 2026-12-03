/**
 * superapp-v1 task 1.6: "Menu hari ini", the sell card and section isolation (Requirements 3.1-3.7).
 * money-first task 4: the photo hero is gone; Menu hari ini now sits inside "Hemat dari dapur".
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { configureApi } from "../lib/api";
import { formatRupiah } from "../lib/format";
import { rupiahFromApi } from "../lib/money";
import { profileStore } from "../state/profile";
import { bundleIndex, bundleJson, demoProfile, favoritesRankingKey, findEntry, jsonResponse, liveFetch } from "../test/bundle";
import { Beranda } from "./Beranda";
import { ClockContext } from "./clock";

const [planKey] = findEntry("POST /api/v1/plan {");
const planJson = bundleJson(planKey) as { plan: { slots: { day: number; slot_index: number; recipe_id: string; cost: number }[] } };
const day0 = planJson.plan.slots.filter((s) => s.day === 0).sort((a, b) => a.slot_index - b.slot_index);

function renderBeranda() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ClockContext.Provider value={() => new Date(2026, 10, 1, 8, 0, 0)}>
        <MemoryRouter>
          <Beranda />
        </MemoryRouter>
      </ClockContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  profileStore.set(null);
});
afterEach(() => {
  vi.restoreAllMocks();
  profileStore.set(null);
});

describe("Menu hari ini", () => {
  it("shows an empty state with one action to Dapur when there is no plan", () => {
    renderBeranda();
    const empty = screen.getByTestId("today-empty");
    expect(within(empty).getByRole("link")).toHaveAttribute("href", "/app/dapur?tab=jadwal");
  });

  it("lists today's meals with the Engine estimate and a link to the dish", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderBeranda();
    const section = within(await screen.findByRole("region", { name: "Menu hari ini" }));
    const links = await section.findAllByRole("link", { name: "Lihat bahan" }, { timeout: 5000 });
    expect(links).toHaveLength(day0.length);
    expect(links[0]).toHaveAttribute("href", `/app/hidangan/${day0[0]?.recipe_id}`);
    expect(section.getAllByText(formatRupiah(rupiahFromApi(day0[0]?.cost ?? 0)), { exact: false }).length).toBeGreaterThan(0);
    expect(section.getAllByText(/porsi/).length).toBe(day0.length);
  });

  it("sits inside the 'Hemat dari dapur' section", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderBeranda();
    const kitchen = within(screen.getByRole("region", { name: "Hemat dari dapur" }));
    expect(await kitchen.findByRole("region", { name: "Menu hari ini" })).toBeInTheDocument();
  });

  it("shows 'Estimasi belum lengkap' instead of zero for an unpriced dish", async () => {
    const recipeId = day0[0]?.recipe_id ?? "";
    const rankingKey = favoritesRankingKey();
    expect(bundleIndex.entries[rankingKey]).toBeDefined();
    const ranking = bundleJson(rankingKey) as { unpriced: unknown[] };
    const withUnpriced = {
      ...ranking,
      unpriced: [{ recipe_id: recipeId, name_id: "X", name_en: "X", commodity_ids: ["kecap_manis"] }],
    };
    configureApi({
      fetch: liveFetch((key) => (key === rankingKey ? jsonResponse(JSON.stringify(withUnpriced)) : undefined)),
      offlineOnly: false,
    });
    profileStore.set(demoProfile());
    renderBeranda();
    const section = within(await screen.findByRole("region", { name: "Menu hari ini" }));
    expect(await section.findByText("Estimasi belum lengkap", {}, { timeout: 5000 })).toBeInTheDocument();
    expect(section.queryByText(/Rp\s?0(?!\d)/)).toBeNull();
  });
});

describe("Sell card", () => {
  it("links to /app/jual", () => {
    renderBeranda();
    const card = within(screen.getByRole("region", { name: "Jual atau berikan barang" }));
    expect(card.getByRole("link", { name: "Jual & Berbagi" })).toHaveAttribute("href", "/app/jual");
  });
});

describe("Section isolation", () => {
  it("keeps the grid and the other sections usable when Menu hari ini fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    configureApi({
      fetch: liveFetch((key) => (key.startsWith("POST /api/v1/plan ") ? new Response("{}", { status: 500 }) : undefined)),
      offlineOnly: false,
    });
    profileStore.set(demoProfile());
    renderBeranda();
    expect((await screen.findAllByRole("alert"))[0]).toHaveTextContent("Bagian ini belum bisa ditampilkan");
    expect(within(screen.getByTestId("modules-available")).getAllByRole("listitem")).toHaveLength(5);
    expect(within(screen.getByTestId("modules-soon")).getAllByRole("listitem")).toHaveLength(3);
    // The module tile (available since task 7.4) and the sell card both lead to /app/jual.
    const jualLinks = screen.getAllByRole("link", { name: "Jual & Berbagi" });
    expect(jualLinks).toHaveLength(2);
    for (const link of jualLinks) expect(link).toHaveAttribute("href", "/app/jual");
    // The money sections do not depend on Menu hari ini: the check-up still lists its rows.
    expect(screen.getByTestId("cek-row-tagihan")).toBeInTheDocument();
  });
});
