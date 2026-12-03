/**
 * superapp-v1 task 4.2: the shopping view of /app/minggu and /app/daftar read the same Needs_List
 * query and show the same numbers (Requirement 13.6).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { AppRoutes } from "../../App";
import { Minggu } from "./Minggu";
import { configureApi } from "../../lib/api";
import { exitDemo } from "../../state/demoSlot";
import { needsChecksStore, needsConfirmStore } from "../../state/needsChecks";
import { profileStore } from "../../state/profile";
import { EMPTY_SCHEDULE, type ScheduleSlot, scheduleStore } from "../../state/schedule";
import { demoProfile, liveFetch } from "../../test/bundle";

const META = { currency: "IDR", province: "nasional", period: "2026-11", price_snapshot_id: "snap-1" };
const SLOT: ScheduleSlot = { date: "2026-11-23", meal: "siang", recipeId: "telur_balado", portions: 2 };
const SAVED_AT = "2026-11-23T02:00:00.000Z";

const line = (id: string, qty: number, cost: number) => ({
  commodity_id: id,
  unit: "g",
  total_qty_base: qty,
  qty_family_base: qty,
  price_per_ref_unit: 30000,
  cost,
  source_tag: "official",
  is_stale: false,
  badge: "official",
});

const LINES = [line("kangkung", 500, 4000), line("tempe", 400, 6000), line("bawang_merah", 100, 3000)];

// Fixture engine response: the 13.000 total is part of the fixture, not computed by the screens.
const NEEDS = (() => {
  const l = { lines: LINES, total: 13000, complete: true, missing_commodity_ids: [] as string[] };
  return {
    ...META,
    weeks: [{ week_start: "2026-11-23", ...l }],
    shopping_list: l,
    total: l.total,
    complete: l.complete,
    missing_commodity_ids: l.missing_commodity_ids,
    subtracted: [],
  };
})();

function setup() {
  const urls: string[] = [];
  const bundle = liveFetch();
  configureApi({
    offlineOnly: false,
    fetch: async (url, init) => {
      urls.push(url);
      if (url.endsWith("/schedule/needs")) return new Response(JSON.stringify(NEEDS), { status: 200 });
      return bundle(url, init);
    },
  });
  profileStore.set(demoProfile());
  return urls;
}

function renderAt(route: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** buku-resep R3.2: /app/minggu redirects to Dapur > Jadwal, so the component is rendered directly. */
function renderMinggu() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/app/minggu"]}>
        <Minggu />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  exitDemo();
  scheduleStore.set(EMPTY_SCHEDULE);
  needsChecksStore.set({});
  needsConfirmStore.set(null);
  profileStore.set(null);
});

describe("Minggu shopping view and Daftar (Requirement 13.6)", () => {
  it("show the same total, the same lines and the same week subtotal for the same fixture", async () => {
    scheduleStore.set({ saved: [SLOT], draft: null, savedAt: SAVED_AT });
    const urls = setup();

    const minggu = renderMinggu();
    await userEvent.click(await screen.findByTestId("minggu-view-shop"));
    const mingguTotal = (await screen.findByTestId("daftar-total")).textContent;
    const mingguLines = [...document.querySelectorAll("[data-testid^='daftar-line-']")].map((e) => e.textContent);
    const mingguWeek = screen.getByTestId("daftar-week-2026-11-23").textContent;
    expect(screen.getByTestId("minggu-open-daftar")).toHaveAttribute("href", "/app/daftar");
    expect(mingguTotal).toContain("13.000");
    expect(mingguLines).toHaveLength(3);
    minggu.unmount();

    renderAt("/app/daftar");
    const daftarTotal = (await screen.findByTestId("daftar-total")).textContent;
    const daftarLines = [...document.querySelectorAll("[data-testid^='daftar-line-']")].map((e) => e.textContent);
    expect(daftarTotal).toBe(mingguTotal);
    expect(daftarLines).toEqual(mingguLines);
    expect(screen.getByTestId("daftar-week-2026-11-23").textContent).toBe(mingguWeek);
    // Minggu did not ask the plan-based shopping list when a Saved_Schedule exists.
    expect(urls.some((u) => u.endsWith("/plan/shopping-list"))).toBe(false);
  });

  it("without a Saved_Schedule shows the same empty state and CTA as /app/daftar (batch 1 item 3)", async () => {
    const urls = setup();
    const minggu = renderMinggu();
    await userEvent.click(await screen.findByTestId("minggu-view-shop"));
    const empty = await screen.findByTestId("daftar-empty");
    expect(empty).toHaveTextContent("Belum ada jadwal tersimpan");
    expect(screen.getByRole("link", { name: "Atur jadwal di Dapur" })).toHaveAttribute("href", "/app/dapur?tab=jadwal");
    expect(screen.queryByTestId("minggu-shop")).toBeNull();
    expect(screen.queryByTestId("minggu-open-daftar")).toBeNull();
    const mingguText = empty.textContent;
    minggu.unmount();

    renderAt("/app/daftar");
    expect((await screen.findByTestId("daftar-empty")).textContent).toBe(mingguText);
    expect(urls.some((u) => u.endsWith("/plan/shopping-list"))).toBe(false);
    expect(urls.some((u) => u.endsWith("/schedule/needs"))).toBe(false);
  });
});
