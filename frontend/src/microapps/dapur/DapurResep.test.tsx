/**
 * spec buku-resep R3 (task 3.3): Dapur opens on Resep; the grid shows Engine costs and changes from
 * the bundled `/dishes/ranking` of all recipes, the honest missing-price state, and the photo
 * fallback. Expected numbers are read from the bundle (real Engine output), never recomputed.
 */

import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { configureApi, rankingBody } from "../../lib/api";
import { keyFor } from "../../lib/canonical";
import { formatRupiah } from "../../lib/format";
import { rupiahFromApi } from "../../lib/money";
import { profileStore } from "../../state/profile";
import { bundleJson, demoProfile, liveFetch, offlineFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";

const rp = (n: number) => formatRupiah(rupiahFromApi(n));

interface Recipes {
  recipes: { id: string }[];
}
interface Grid {
  ranked: { recipe_id: string; cost_now: number; delta_rupiah: number }[];
  unpriced: { recipe_id: string; commodity_ids: string[] }[];
}

const recipeIds = (bundleJson("GET /api/v1/recipes") as Recipes).recipes.map((r) => r.id);
const grid = bundleJson(
  keyFor("POST", "/api/v1/dishes/ranking", { ...rankingBody(demoProfile()), recipe_ids: recipeIds }),
) as Grid;

afterEach(() => profileStore.set(null));

function setup(offline = false) {
  configureApi(offline ? { fetch: offlineFetch(), offlineOnly: true } : { fetch: liveFetch(), offlineOnly: false });
  profileStore.set(demoProfile());
}

describe("Dapur tabs (R3.1)", () => {
  it("opens on Resep, with three tabs, and Resep selected", async () => {
    setup();
    renderApp("/app/dapur");
    expect(await screen.findByTestId("dapur-resep")).toBeInTheDocument();
    const tabs = screen.getAllByRole("tab").map((t) => [t.textContent, t.getAttribute("aria-selected")]);
    expect(tabs).toEqual([
      ["Resep", "true"],
      ["Jadwal", "false"],
      ["Harga & tukar", "false"],
    ]);
    expect(screen.queryByTestId("dapur-numbers")).toBeNull();
  });

  it("deep-links ?tab=jadwal and ?tab=harga, and an unknown tab falls back to Resep", async () => {
    setup();
    const jadwal = renderApp("/app/dapur?tab=jadwal");
    expect(await screen.findByTestId("dapur-numbers")).toBeInTheDocument();
    jadwal.unmount();
    const harga = renderApp("/app/dapur?tab=harga");
    expect(await screen.findByRole("tab", { name: "Harga & tukar" })).toHaveAttribute("aria-selected", "true");
    expect(document.getElementById("dapur-panel-harga")).not.toBeNull();
    harga.unmount();
    renderApp("/app/dapur?tab=nope");
    expect(await screen.findByTestId("dapur-resep")).toBeInTheDocument();
  });

  it("switches tabs by click and by arrow keys", async () => {
    setup();
    renderApp("/app/dapur");
    await userEvent.click(await screen.findByRole("tab", { name: "Jadwal" }));
    expect(await screen.findByTestId("dapur-numbers")).toBeInTheDocument();
    screen.getByRole("tab", { name: "Jadwal" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(await screen.findByTestId("dapur-resep")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Resep" })).toHaveFocus();
  });

  it("redirects /app/minggu to Dapur > Jadwal (R3.2)", async () => {
    setup();
    renderApp("/app/minggu");
    expect(await screen.findByTestId("dapur-numbers")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Jadwal" })).toHaveAttribute("aria-selected", "true");
  });

  it('Beranda "Buka Dapur" opens Resep (R3.3)', async () => {
    setup();
    renderApp("/app");
    await userEvent.click(await screen.findByRole("link", { name: "Buka Dapur" }));
    expect(await screen.findByTestId("dapur-resep")).toBeInTheDocument();
  });
});

describe("Resep grid (R3.4-R3.7)", () => {
  it("shows the heading, the count and family size, and one card link per recipe", async () => {
    setup();
    renderApp("/app/dapur");
    expect(await screen.findByRole("heading", { name: "Masak apa hari ini?" })).toBeInTheDocument();
    expect(await screen.findByTestId("resep-sub")).toHaveTextContent(
      "8 resep keluarga · biaya sekali masak untuk 2 dewasa, 2 anak",
    );
    const cards = within(await screen.findByTestId("resep-grid")).getAllByRole("link");
    expect(cards).toHaveLength(recipeIds.length);
    expect(cards.map((c) => c.getAttribute("href"))).toEqual(recipeIds.map((id) => `/app/hidangan/${id}`));
  });

  it("a priced card shows the Engine cost, the Engine change and the first three ingredients in line order", async () => {
    setup();
    renderApp("/app/dapur");
    const row = grid.ranked.find((r) => r.recipe_id === "telur_balado")!;
    const card = await screen.findByTestId("resep-card-telur_balado");
    expect(await within(card).findByText(rp(row.cost_now))).toBeInTheDocument();
    expect(card).toHaveAttribute("aria-label", `Telur Balado, ${rp(row.cost_now)} sekali masak`);
    const change = card.querySelector("[data-direction]")!;
    expect(change.getAttribute("data-direction")).toBe(row.delta_rupiah > 0 ? "up" : "down");
    expect(change.textContent).toContain(formatRupiah(rupiahFromApi(row.delta_rupiah), "magnitude"));
    expect(await within(card).findByTestId("resep-teaser")).toHaveTextContent(
      "Telur Ayam Ras · cabai merah keriting · bawang merah",
    );
  });

  it("an unpriced card shows Estimasi belum lengkap and the missing commodity, never a rupiah figure", async () => {
    setup();
    renderApp("/app/dapur");
    expect(grid.unpriced.map((u) => u.recipe_id).sort()).toEqual(["semur_daging", "tempe_orek", "tumis_kangkung"]);
    const card = await screen.findByTestId("resep-card-tumis_kangkung");
    expect(await within(card).findByTestId("resep-incomplete")).toHaveTextContent("Estimasi belum lengkap");
    expect(await within(card).findByText("Harga kecap manis belum ada")).toBeInTheDocument();
    expect(card.textContent).not.toMatch(/Rp/);
    expect(card).toHaveAttribute("aria-label", "Tumis Kangkung, estimasi belum lengkap");
  });

  it("one summary card names the missing commodity and opens the own-price sheet", async () => {
    setup();
    renderApp("/app/dapur");
    const summary = await screen.findByTestId("resep-missing");
    expect(summary).toHaveTextContent("3 resep belum bisa dihitung");
    expect(summary).toHaveTextContent("Belum ada harga resmi untuk kecap manis.");
    expect(screen.getAllByTestId("resep-missing")).toHaveLength(1);
    await userEvent.click(within(summary).getByRole("button", { name: "Isi harga kecap manis" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it('a missing photo shows the placeholder with "Foto menyusul"', async () => {
    setup();
    renderApp("/app/dapur");
    const card = await screen.findByTestId("resep-card-sayur_asam");
    const img = card.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("/dishes/sayur_asam.webp");
    fireEvent.error(img);
    const art = within(card).getByTestId("placeholder-art");
    expect(art).toHaveTextContent("Foto menyusul");
    expect(card.querySelector("img")).toBeNull();
  });

  it("works in the offline demo from the bundle (all cards answered, no offline message)", async () => {
    setup(true);
    renderApp("/app/dapur");
    const row = grid.ranked.find((r) => r.recipe_id === "sayur_asam")!;
    expect(await within(await screen.findByTestId("resep-card-sayur_asam")).findByText(rp(row.cost_now))).toBeInTheDocument();
    expect(await within(screen.getByTestId("resep-card-semur_daging")).findByTestId("resep-incomplete")).toBeInTheDocument();
    expect(screen.queryByText("Perlu koneksi untuk data ini.")).toBeNull();
  });
});
