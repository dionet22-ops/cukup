/**
 * bento-ui task 7.13: every app screen rendered through the real /app routes with the demo-bundle
 * fixtures, plus the Rencana accept/decline/undo flow and the Minggu Belanja effect of accepted swaps.
 * Expected values are read from the bundle (real engine output), never recomputed here.
 */

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { configureApi } from "../lib/api";
import { formatRupiah } from "../lib/format";
import { rupiahFromApi } from "../lib/money";
import { profileStore } from "../state/profile";
import { acceptSwap } from "../state/swaps";
import { wishlistStore } from "../state/wishlist";
import { bundleJson, demoProfile, findEntry, liveFetch } from "../test/bundle";
import { renderApp, renderElement } from "../test/render";
import { Minggu } from "./dapur/Minggu";

const rp = (n: number) => formatRupiah(rupiahFromApi(n));

interface PlanChange {
  action_id: string;
  savings: number;
  kind: string;
}
interface PlanJson {
  period: string;
  plan: {
    total: number;
    baseline_total: number;
    total_savings: number;
    changes: PlanChange[];
    slots: { day: number; swap_rule_id?: string | null }[];
  };
}
const [planKey] = findEntry("POST /api/v1/plan {");
const planJson = bundleJson(planKey) as PlanJson;
const swapActionIds = planJson.plan.changes.filter((c) => c.kind === "swap").map((c) => c.action_id);

function setup() {
  configureApi({ fetch: liveFetch(), offlineOnly: false });
  profileStore.set(demoProfile());
}

describe("screens render with bundle fixtures", () => {
  it("Bulan ini", async () => {
    setup();
    renderApp("/app/bulan-ini");
    expect(await screen.findByTestId("dish-telur_balado")).toBeInTheDocument();
    expect(await screen.findByTestId("bulan-rise")).toHaveTextContent(/Rp /);
  });

  it("Rencana shows the engine baseline total and budget", async () => {
    setup();
    renderApp("/app/rencana");
    expect(await screen.findByTestId("rencana-total")).toHaveTextContent(rp(planJson.plan.baseline_total));
    // polish-v2 6.4: the Decision_Card names the dish and the ingredient swap.
    expect(screen.getByTestId("suggestion-text")).toHaveTextContent(/Ganti bahan di/);
    expect(screen.getByTestId("decision-to")).toHaveTextContent(/tempe/i);
  });

  it("Minggu menu lists every calendar date of the plan month with meal labels", async () => {
    setup();
    // buku-resep R3.2: /app/minggu redirects to Dapur > Jadwal; the Minggu component is rendered directly.
    renderElement(<Minggu />, "/app/minggu");
    const menu = await screen.findByTestId("minggu-menu");
    const last = new Date(Date.UTC(Number(planJson.period.slice(0, 4)), Number(planJson.period.slice(5, 7)), 0)).getUTCDate();
    await within(menu).findAllByText(/ · (makan siang|makan malam|sarapan)$/);
    expect(menu.querySelectorAll("section")).toHaveLength(last);
    expect(within(menu).queryByText(/Hari \d/)).not.toBeInTheDocument();
  });

  it("Detail hidangan shows engine before and after costs", async () => {
    setup();
    renderApp("/app/hidangan/telur_balado");
    const [deltaKey] = findEntry("POST /api/v1/dishes/telur_balado/delta");
    const delta = (bundleJson(deltaKey) as { delta: { cost_prev: number; cost_now: number } }).delta;
    expect(await screen.findByText("Rincian hidangan")).toBeInTheDocument();
    expect((await screen.findAllByText(rp(delta.cost_now))).length).toBeGreaterThan(0);
    expect(screen.getAllByText(rp(delta.cost_prev)).length).toBeGreaterThan(0);
    expect(await screen.findByTestId("drivers")).toBeInTheDocument();
    expect(await screen.findByTestId("explanation")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Harga di pasarku beda?" })).toBeInTheDocument();
  });

  it("Pasar splits movers into Menambah biaya and Mengurangi biaya by engine impact", async () => {
    setup();
    renderApp("/app/pasar");
    const [moversKey] = findEntry("POST /api/v1/market/movers");
    const movers = (bundleJson(moversKey) as { market: { movers: { impact: number }[] } }).market.movers;
    const up = movers.filter((m) => m.impact > 0).length;
    const down = movers.filter((m) => m.impact < 0).length;

    expect(await screen.findByRole("heading", { name: "Menambah biaya" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Mengurangi biaya" })).toBeInTheDocument();
    expect(up + down).toBeGreaterThan(0);
    const rows = (id: string) => screen.queryByTestId(id)?.querySelectorAll("li").length ?? 0;
    expect(rows("movers-up")).toBe(up);
    expect(rows("movers-down")).toBe(down);
  });

  it("Dompet shows the accepted-only savings and one dish entry for the accepted swap", async () => {
    setup();
    const swap = planJson.plan.changes.find((c) => c.kind === "swap") as PlanChange & {
      recipe_id: string;
      rule_id: string;
    };
    acceptSwap(swap.recipe_id, swap.rule_id);
    renderApp("/app/dompet");
    expect(await screen.findByTestId("dompet-hero")).toHaveTextContent(rp(148956));
    expect(swap.savings).toBe(148956);
    expect(planJson.plan.total_savings).toBe(planJson.plan.baseline_total - planJson.plan.total);
    const dishes = await within(await screen.findByTestId("dompet-breakdown")).findAllByTestId("dompet-dish");
    expect(dishes).toHaveLength(1);
    expect(await screen.findByText("Sisa setelah pos yang dicatat")).toBeInTheDocument();
  });

  it("Tunda shows hours of work from the engine", async () => {
    setup();
    wishlistStore.set([{ id: "demo-stroller", name: "Kereta bayi", price: 3500000, createdAt: new Date().toISOString() }]);
    renderApp("/app/tunda");
    const item = (await screen.findByRole("heading", { name: "Kereta bayi" })).closest("div")?.parentElement as HTMLElement;
    expect(await within(item).findByText(/30/)).toHaveTextContent("30");
    expect(within(item).getByText(/jam kerja/)).toBeInTheDocument();
  });
});

describe("Rencana accept, decline and undo flow", () => {
  it("moves Suggested -> Accepted -> Suggested and switches between baseline_total and total", async () => {
    setup();
    renderApp("/app/rencana");
    const total = await screen.findByTestId("rencana-total");
    expect(total).toHaveTextContent(rp(planJson.plan.baseline_total));

    await userEvent.click(screen.getByRole("button", { name: "Terima perubahan" }));
    expect(screen.getByTestId("rencana-total")).toHaveTextContent(rp(planJson.plan.total));
    expect(screen.getByRole("status")).toHaveTextContent("Perubahan diterapkan. Rencana dan daftar belanja diperbarui.");
    expect(screen.queryByRole("button", { name: "Terima perubahan" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Batalkan" }));
    expect(screen.getByTestId("rencana-total")).toHaveTextContent(rp(planJson.plan.baseline_total));
    expect(screen.getByRole("button", { name: "Terima perubahan" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Tetap pakai / })).toBeInTheDocument();
  });

  it("moves Suggested -> Declined -> Suggested and keeps the baseline total", async () => {
    setup();
    renderApp("/app/rencana");
    await screen.findByTestId("rencana-total");

    await userEvent.click(screen.getByRole("button", { name: /^Tetap pakai / }));
    expect(screen.getByRole("status")).toHaveTextContent("Tukar ditolak");
    expect(screen.getByTestId("alternatives")).toBeInTheDocument();
    expect(screen.getByTestId("rencana-total")).toHaveTextContent(rp(planJson.plan.baseline_total));
    expect(screen.queryByRole("button", { name: "Terima perubahan" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Batalkan" }));
    expect(screen.getByRole("button", { name: "Terima perubahan" })).toBeInTheDocument();
    expect(screen.queryByTestId("alternatives")).not.toBeInTheDocument();
    expect(screen.getByTestId("rencana-total")).toHaveTextContent(rp(planJson.plan.baseline_total));
  });
});

describe("Minggu Belanja and accepted swaps", () => {
  const swappedWeeks = [...new Set(planJson.plan.slots.filter((s) => s.swap_rule_id).map((s) => (s.day - (s.day % 7)) / 7))]
    .filter((w) => w <= 3)
    .sort();

  it("the demo plan swaps ayam to tempe in at least one of the four weeks", () => {
    expect(swapActionIds).toHaveLength(1);
    expect(swappedWeeks.length).toBeGreaterThan(0);
  });

  it("after Terima in Rencana, Minggu Belanja shows the Needs_List (no Saved_Schedule: same empty state as Daftar)", async () => {
    // Batch 1 item 3 (Requirement 13.6): the shopping view never falls back to the plan-based list.
    setup();
    const first = renderApp("/app/rencana");
    await screen.findByTestId("rencana-total");
    await userEvent.click(screen.getByRole("button", { name: "Terima perubahan" }));
    expect(screen.getByTestId("rencana-total")).toHaveTextContent(rp(planJson.plan.total));
    first.unmount();

    renderElement(<Minggu />, "/app/minggu");
    await userEvent.click(await screen.findByTestId("minggu-view-shop"));
    expect(await screen.findByTestId("daftar-empty")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Atur jadwal di Dapur" })).toHaveAttribute("href", "/app/dapur?tab=jadwal");
    expect(screen.queryByTestId("minggu-shop")).toBeNull();
  });
});
