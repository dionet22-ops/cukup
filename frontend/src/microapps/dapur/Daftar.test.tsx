/**
 * superapp-v1 task 4.1: Needs_List screen (Requirements 13.1-13.5, 13.7, 17.1).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { AppRoutes } from "../../App";
import { configureApi } from "../../lib/api";
import { demoExtrasFromHousehold, DEMO_KEYS, enterDemo, exitDemo } from "../../state/demoSlot";
import { demoNeedsChecksStore, demoNeedsConfirmStore, needsChecksStore, needsConfirmStore } from "../../state/needsChecks";
import { profileStore } from "../../state/profile";
import { purchasesStore } from "../../state/purchases";
import { demoScheduleStore, EMPTY_SCHEDULE, type ScheduleSlot, scheduleStore } from "../../state/schedule";
import { bundleJson, demoProfile, liveFetch, offlineFetch } from "../../test/bundle";
import { demoHouseholdResponse } from "../../lib/schemas";

const META = { currency: "IDR", province: "nasional", period: "2026-11", price_snapshot_id: "snap-1" };
const SLOT: ScheduleSlot = { date: "2026-11-23", meal: "siang", recipeId: "telur_balado", portions: 2 };
const SAVED_AT = "2026-11-23T02:00:00.000Z";

const line = (id: string, qty: number, cost: number | null) => ({
  commodity_id: id,
  unit: "g",
  total_qty_base: qty,
  qty_family_base: qty,
  price_per_ref_unit: cost === null ? null : 30000,
  cost,
  source_tag: cost === null ? null : "official",
  is_stale: false,
  badge: "official",
});

function list(lines: ReturnType<typeof line>[], total: number) {
  return {
    lines,
    total,
    complete: lines.every((l) => l.cost !== null),
    missing_commodity_ids: lines.filter((l) => l.cost === null).map((l) => l.commodity_id),
  };
}

const ALL = [line("kangkung", 500, 4000), line("tempe", 400, 6000), line("bawang_merah", 100, 3000)];

function needsBody(owned: string[] | undefined, lines = ALL, totalOverride?: number) {
  const kept = lines.filter((l) => !(owned ?? []).includes(l.commodity_id));
  const sum = kept.reduce((n, l) => n + (l.cost ?? 0), 0); // test fixture only
  const l = list(kept, totalOverride ?? sum);
  return {
    ...META,
    weeks: [{ week_start: "2026-11-23", ...l }],
    shopping_list: l,
    total: l.total,
    complete: l.complete,
    missing_commodity_ids: l.missing_commodity_ids,
    subtracted: lines.filter((x) => (owned ?? []).includes(x.commodity_id)),
  };
}

interface Call {
  url: string;
  raw: Record<string, unknown>;
}

function setup(opts: { lines?: ReturnType<typeof line>[]; fail?: () => boolean } = {}) {
  const calls: Call[] = [];
  const bundle = liveFetch();
  configureApi({
    offlineOnly: false,
    fetch: async (url, init) => {
      const raw = typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : {};
      calls.push({ url, raw });
      if (url.endsWith("/schedule/needs")) {
        if (opts.fail?.()) return new Response("{}", { status: 500 });
        return new Response(JSON.stringify(needsBody(raw.owned as string[] | undefined, opts.lines)), { status: 200 });
      }
      return bundle(url, init);
    },
  });
  profileStore.set(demoProfile());
  return calls;
}

function renderDaftar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/app/daftar"]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const needsCalls = (calls: Call[]) => calls.filter((c) => c.url.endsWith("/schedule/needs"));

afterEach(() => {
  exitDemo();
  scheduleStore.set(EMPTY_SCHEDULE);
  needsChecksStore.set({});
  needsConfirmStore.set(null);
  purchasesStore.set([]);
  profileStore.set(null);
});

describe("Daftar", () => {
  it("groups the Engine lines by category and shows the Engine total", async () => {
    scheduleStore.set({ saved: [SLOT], draft: null, savedAt: SAVED_AT });
    setup();
    renderDaftar();
    const week = await screen.findByTestId("daftar-week-2026-11-23");
    expect(within(within(week).getByTestId("daftar-cat-vegetable")).getByTestId("daftar-line-kangkung")).toBeInTheDocument();
    expect(within(within(week).getByTestId("daftar-cat-protein_plant")).getByTestId("daftar-line-tempe")).toBeInTheDocument();
    expect(within(within(week).getByTestId("daftar-cat-spice")).getByTestId("daftar-line-bawang_merah")).toBeInTheDocument();
    expect(within(screen.getByTestId("daftar-line-kangkung")).getByText("500 g")).toBeInTheDocument();
    expect(screen.getByTestId("daftar-total")).toHaveTextContent("13.000");
    expect(screen.queryByTestId("daftar-incomplete")).toBeNull();
    expect(screen.getByTestId("daftar-manual")).toHaveTextContent("bukan keranjang toko");
    expect(screen.getByTestId("daftar-rounding-note")).toHaveTextContent(
      "Bisa beda beberapa rupiah dari estimasi di Dapur karena pembulatan per bahan.",
    );
    // The green total card counts the lines it lists and the ones ticked (counts, not money).
    const rows = document.querySelectorAll("[data-testid^='daftar-line-']").length;
    expect(rows).toBeGreaterThan(0);
    expect(screen.getByTestId("daftar-count")).toHaveTextContent(`${rows} bahan`);
    expect(screen.getByTestId("daftar-checked")).toHaveTextContent("0 dicentang");
  });

  it("shows the empty state with an action to Dapur when nothing is saved", async () => {
    const calls = setup();
    renderDaftar();
    const empty = await screen.findByTestId("daftar-empty");
    expect(within(empty).getByRole("link", { name: "Atur jadwal di Dapur" })).toHaveAttribute("href", "/app/dapur?tab=jadwal");
    expect(screen.queryByTestId("daftar-rounding-note")).toBeNull();
    expect(needsCalls(calls)).toHaveLength(0);
  });

  it("shows an incomplete total and never zero for unpriced lines", async () => {
    scheduleStore.set({ saved: [SLOT], draft: null, savedAt: SAVED_AT });
    setup({ lines: [line("kangkung", 500, 4000), line("tempe", 400, null)] });
    renderDaftar();
    await screen.findByTestId("daftar-incomplete");
    expect(screen.getByTestId("daftar-incomplete")).toHaveTextContent("Estimasi belum lengkap");
    const row = screen.getByTestId("daftar-line-tempe");
    expect(within(row).getByText("harga belum ada")).toBeInTheDocument();
    expect(row.querySelector("[data-money]")).toBeNull();
  });

  it("a tick does not change purchases or actual spend and sends no budget request", async () => {
    scheduleStore.set({ saved: [SLOT], draft: null, savedAt: SAVED_AT });
    purchasesStore.set([{ id: "p1", date: "2026-11-23", amountRp: 5000 }]);
    const purchasesBefore = localStorage.getItem("cukup.purchases.v1");
    const calls = setup();
    renderDaftar();
    await userEvent.click(await screen.findByRole("checkbox", { name: /Kangkung/ }));
    expect(purchasesStore.get()).toEqual([{ id: "p1", date: "2026-11-23", amountRp: 5000 }]);
    expect(localStorage.getItem("cukup.purchases.v1")).toBe(purchasesBefore);
    expect(calls.some((c) => c.url.includes("/budget/"))).toBe(false);
  });

  it("stores a tick per weekStart:commodityId on the device and restores it", async () => {
    scheduleStore.set({ saved: [SLOT], draft: null, savedAt: SAVED_AT });
    setup();
    const first = renderDaftar();
    const box = await screen.findByRole("checkbox", { name: /Kangkung/ });
    expect(box).not.toBeChecked();
    await userEvent.click(box);
    expect(needsChecksStore.get()).toEqual({ "2026-11-23:kangkung": true });
    expect(screen.getByTestId("daftar-checked")).toHaveTextContent("1 dicentang");
    expect(JSON.parse(localStorage.getItem("cukup.needsChecks.v1") ?? "{}")).toEqual({ "2026-11-23:kangkung": true });
    first.unmount();
    needsChecksStore.reload();
    renderDaftar();
    expect(await screen.findByRole("checkbox", { name: /Kangkung/ })).toBeChecked();
    await userEvent.click(screen.getByRole("checkbox", { name: /Kangkung/ }));
    expect(needsChecksStore.get()).toEqual({});
  });

  it("keeps demo and personal ticks apart and removes demo ticks with the demo cleanup", async () => {
    needsChecksStore.set({ "2026-11-23:tempe": true });
    const personal = localStorage.getItem("cukup.needsChecks.v1");
    expect(enterDemo(demoProfile()).ok).toBe(true);
    demoScheduleStore.set({ saved: [SLOT], draft: null, savedAt: SAVED_AT });
    setup();
    profileStore.set(null);
    renderDaftar();
    const box = await screen.findByRole("checkbox", { name: /Kangkung/ });
    await userEvent.click(box);
    expect(demoNeedsChecksStore.get()).toEqual({ "2026-11-23:kangkung": true });
    expect(localStorage.getItem(DEMO_KEYS.needsChecks)).not.toBeNull();
    expect(localStorage.getItem("cukup.needsChecks.v1")).toBe(personal);
    exitDemo();
    expect(localStorage.getItem(DEMO_KEYS.needsChecks)).toBeNull();
    expect(localStorage.getItem(DEMO_KEYS.needsConfirm)).toBeNull();
    expect(needsChecksStore.get()).toEqual({ "2026-11-23:tempe": true });
  });

  it("a draft edit does not change the request or the list", async () => {
    const draft: ScheduleSlot[] = [{ ...SLOT, portions: 9 }];
    scheduleStore.set({ saved: [SLOT], draft, savedAt: SAVED_AT });
    const calls = setup();
    renderDaftar();
    await screen.findByTestId("daftar-total");
    const sent = needsCalls(calls);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.raw.slots).toEqual([{ date: "2026-11-23", meal: "siang", recipe_id: "telur_balado", portions: 2 }]);
  });

  it("shows an error with retry and recovers", async () => {
    scheduleStore.set({ saved: [SLOT], draft: null, savedAt: SAVED_AT });
    let fail = true;
    const calls = setup({ fail: () => fail });
    renderDaftar();
    const alert = await screen.findByRole("alert");
    fail = false;
    await userEvent.click(within(alert).getByRole("button", { name: "Coba lagi" }));
    await screen.findByTestId("daftar-total");
    expect(needsCalls(calls)).toHaveLength(2);
  });

  it("repeats a confirmed subtraction after a reload, only for the same Saved_Schedule", async () => {
    scheduleStore.set({ saved: [SLOT], draft: null, savedAt: SAVED_AT });
    needsConfirmStore.set({ savedAt: SAVED_AT, confirmed: true, owned: ["tempe"] });
    const calls = setup();
    renderDaftar();
    await screen.findByTestId("daftar-total");
    expect(needsCalls(calls)[0]!.raw.owned).toEqual(["tempe"]);
    expect(screen.queryByTestId("daftar-line-tempe")).toBeNull();
    expect(screen.getByTestId("daftar-total")).toHaveTextContent("7.000");
    expect(screen.getByTestId("daftar-subtracted")).toHaveTextContent("Tempe");
  });

  it("ignores a confirmation of an earlier save, and marks alone never subtract", async () => {
    scheduleStore.set({ saved: [SLOT], draft: null, savedAt: "2026-11-24T02:00:00.000Z" });
    needsConfirmStore.set({ savedAt: SAVED_AT, confirmed: true, owned: ["tempe"] });
    localStorage.setItem("cukup.owned.v1", JSON.stringify(["telur_balado|tempe"]));
    const calls = setup();
    renderDaftar();
    await screen.findByTestId("daftar-total");
    expect("owned" in needsCalls(calls)[0]!.raw).toBe(false);
    expect(screen.getByTestId("daftar-line-tempe")).toBeInTheDocument();
    localStorage.removeItem("cukup.owned.v1");
  });

  it("has no product, promo, cart or checkout element", async () => {
    scheduleStore.set({ saved: [SLOT], draft: null, savedAt: SAVED_AT });
    setup();
    renderDaftar();
    await screen.findByTestId("daftar-total");
    expect(screen.queryByRole("button", { name: /keranjang|cart|checkout|bayar|beli|promo|diskon/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /keranjang|cart|checkout|bayar|promo|diskon/i })).toBeNull();
    expect(document.querySelector("[data-testid*='cart'], [data-testid*='checkout'], [data-testid*='promo']")).toBeNull();
  });
});

describe("Daftar in demo mode", () => {
  const demoHousehold = () => demoHouseholdResponse.parse(bundleJson("GET /api/v1/demo/household")).household;

  it("answers the demo schedule from the bundle with the bundled request", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    expect(enterDemo(demoProfile(), demoExtrasFromHousehold(demoHousehold())).ok).toBe(true);
    renderDaftar();
    await screen.findByTestId("daftar-total");
    const rows = document.querySelectorAll("[data-testid^='daftar-line-']");
    expect(rows.length).toBeGreaterThan(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the offline message for a request the bundle does not contain", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    expect(enterDemo(demoProfile()).ok).toBe(true);
    demoScheduleStore.set({
      saved: [{ date: "2026-12-01", meal: "pagi", recipeId: "telur_balado", portions: 7 }],
      draft: null,
      savedAt: SAVED_AT,
    });
    demoNeedsConfirmStore.set(null);
    renderDaftar();
    expect(await screen.findByRole("alert")).toHaveTextContent("Perlu koneksi untuk data ini.");
  });
});
