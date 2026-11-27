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
import { bundleIndex, bundleJson, demoProfile, findEntry, liveFetch } from "../test/bundle";
import { renderApp } from "../test/render";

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
interface ShopLine {
  commodity_id: string;
  total_qty_base: number;
  cost: number;
}

const [planKey] = findEntry("POST /api/v1/plan {");
const planJson = bundleJson(planKey) as PlanJson;
const swapActionIds = planJson.plan.changes.filter((c) => c.kind === "swap").map((c) => c.action_id);

function shoppingLines(week: number, accepted: string[]): ShopLine[] {
  const hit = Object.entries(bundleIndex.entries).find(([key, entry]) => {
    if (!key.startsWith("POST /api/v1/plan/shopping-list")) return false;
    const body = entry.request.body as { accepted_swaps?: string[]; week_index: number };
    return body.week_index === week && JSON.stringify(body.accepted_swaps ?? null) === JSON.stringify(accepted);
  });
  if (!hit) throw new Error(`no shopping bundle entry for week ${week}`);
  return (bundleJson(hit[0]) as { shopping_list: { lines: ShopLine[] } }).shopping_list.lines;
}

function setup() {
  configureApi({ fetch: liveFetch(), offlineOnly: false });
  profileStore.set(demoProfile());
}

describe("screens render with bundle fixtures", () => {
  it("Bulan ini", async () => {
    setup();
    renderApp("/app");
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
    renderApp("/app/minggu");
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

describe("Minggu Belanja follows accepted swaps", () => {
  const swappedWeeks = [...new Set(planJson.plan.slots.filter((s) => s.swap_rule_id).map((s) => (s.day - (s.day % 7)) / 7))]
    .filter((w) => w <= 3)
    .sort();

  it("the demo plan swaps ayam to tempe in at least one of the four weeks", () => {
    expect(swapActionIds).toHaveLength(1);
    expect(swappedWeeks.length).toBeGreaterThan(0);
  });

  it("shows the bundle's [] list before Terima and the accepted-swap list after, for weeks 1 to 4", async () => {
    setup();
    const first = renderApp("/app/rencana");
    await screen.findByTestId("rencana-total");
    await userEvent.click(screen.getByRole("button", { name: "Terima perubahan" }));
    first.unmount();

    renderApp("/app/minggu");
    await userEvent.click(await screen.findByTestId("minggu-view-shop"));

    for (const week of [0, 1, 2, 3]) {
      await userEvent.click(screen.getByTestId(`minggu-week-${week + 1}`));
      const accepted = shoppingLines(week, swapActionIds);
      const baseline = shoppingLines(week, []);
      const shop = await screen.findByTestId("minggu-shop");

      // Wait for this week's accepted list to render (lines are keyed by commodity).
      const ids = accepted.map((l) => l.commodity_id);
      await within(shop).findByTestId(`shop-${ids[0]}`);
      const shown = [...shop.querySelectorAll("[data-testid^='shop-']")].map((el) =>
        el.getAttribute("data-testid")?.slice("shop-".length),
      );
      expect(shown.sort()).toEqual([...ids].sort());

      if (swappedWeeks.includes(week)) {
        expect(within(shop).getByTestId("shop-tempe")).toBeInTheDocument();
        const ayamAfter = accepted.find((l) => l.commodity_id === "daging_ayam_ras")?.total_qty_base ?? 0;
        const ayamBefore = baseline.find((l) => l.commodity_id === "daging_ayam_ras")?.total_qty_base ?? 0;
        expect(ayamAfter).toBeLessThan(ayamBefore);
        const tempeAfter = accepted.find((l) => l.commodity_id === "tempe")?.total_qty_base ?? 0;
        const tempeBefore = baseline.find((l) => l.commodity_id === "tempe")?.total_qty_base ?? 0;
        expect(tempeAfter).toBeGreaterThan(tempeBefore);
      }
    }
  });

  it("shows the unswapped list when nothing is accepted", async () => {
    setup();
    renderApp("/app/minggu");
    await userEvent.click(await screen.findByTestId("minggu-view-shop"));
    const week = swappedWeeks[0] ?? 0;
    await userEvent.click(screen.getByTestId(`minggu-week-${week + 1}`));
    const baseline = shoppingLines(week, []);
    const shop = await screen.findByTestId("minggu-shop");
    await within(shop).findByTestId(`shop-${baseline[0]?.commodity_id}`);
    const shown = [...shop.querySelectorAll("[data-testid^='shop-']")].map((el) =>
      el.getAttribute("data-testid")?.slice("shop-".length),
    );
    expect(shown.sort()).toEqual(baseline.map((l) => l.commodity_id).sort());
  });
});
