/**
 * superapp-v1 task 2.9: the fictional demo Saved_Schedule and Kitchen_Budget, "Menu hari ini" reading
 * the Saved_Schedule, and the offline demo build for drafts that the bundle does not contain
 * (Requirements 3.1, 19.3, 19.4, 9.7).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { AppRoutes } from "../App";
import { Beranda } from "../app/Beranda";
import { ClockContext } from "../app/clock";
import {
  configureApi,
  postBudgetRemaining,
  postScheduleCost,
  postScheduleNeeds,
  scheduleCostBody,
  scheduleNeedsBody,
} from "../lib/api";
import { keyFor } from "../lib/canonical";
import { formatRupiah } from "../lib/format";
import { rawInt, rupiahFromApi } from "../lib/money";
import { demoHouseholdResponse } from "../lib/schemas";
import { bundleIndex, bundleJson, demoProfile, liveFetch, offlineFetch } from "../test/bundle";
import { activeKitchenBudgetStore, activePurchasesStore, activeScheduleStore } from "./activeSlot";
import { demoExtrasFromHousehold, enterDemo } from "./demoSlot";
import { kitchenBudgetStore } from "./kitchenBudget";
import { profileStore } from "./profile";
import { purchasesStore } from "./purchases";
import { type ScheduleSlot, scheduleStore } from "./schedule";

const household = demoHouseholdResponse.parse(bundleJson("GET /api/v1/demo/household")).household;
const extras = demoExtrasFromHousehold(household);

/** Bundle key of the request the frontend sends for the cost of `slots` (optionally vs `compareTo`). */
const costKey = (slots: ScheduleSlot[], compareTo?: ScheduleSlot[]) =>
  keyFor("POST", "/api/v1/schedule/cost", scheduleCostBody(demoProfile(), slots, compareTo));
const needsKey = (slots: ScheduleSlot[]) =>
  keyFor("POST", "/api/v1/schedule/needs", scheduleNeedsBody(demoProfile(), slots));
/** Key of the full demo Saved_Schedule cost (exact key; many single-slot variants also hold 14 slots). */
const fullKey = () => costKey(extras.schedule ?? []);

function renderAt(route: string, now: Date, ui?: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ClockContext.Provider value={() => now}>
        <MemoryRouter initialEntries={[route]}>{ui ?? <AppRoutes />}</MemoryRouter>
      </ClockContext.Provider>
    </QueryClientProvider>,
  );
}

describe("demo Saved_Schedule and Kitchen_Budget", () => {
  it("are 7 fixed days with portions and a budget with no spend", () => {
    const slots = extras.schedule ?? [];
    expect(slots).toHaveLength(14);
    expect(new Set(slots.map((s) => s.date)).size).toBe(7);
    expect(slots.every((s) => s.portions >= 1)).toBe(true);
    expect(extras.kitchenBudget).toEqual({ periodStart: "2026-11-01", amountRp: 1300000 });
  });

  it("load into the Demo_Slot and leave the personal keys untouched", () => {
    kitchenBudgetStore.set({ periodStart: "2026-10-01", amountRp: 111 });
    scheduleStore.set({ saved: [], draft: null, savedAt: "personal" });
    const before = [
      localStorage.getItem("cukup.kitchenBudget.v1"),
      localStorage.getItem("cukup.schedule.v1"),
      localStorage.getItem("cukup.purchases.v1"),
    ];
    expect(enterDemo(demoProfile(), extras).ok).toBe(true);
    expect(activeScheduleStore().get().saved).toHaveLength(14);
    expect(activeScheduleStore().get().draft).toBeNull();
    expect(activeKitchenBudgetStore().get()?.amountRp).toBe(1300000);
    expect(activePurchasesStore().get()).toEqual([]);
    expect(scheduleStore.get().savedAt).toBe("personal");
    expect(kitchenBudgetStore.get()?.amountRp).toBe(111);
    expect(purchasesStore.get()).toEqual([]);
    expect([
      localStorage.getItem("cukup.kitchenBudget.v1"),
      localStorage.getItem("cukup.schedule.v1"),
      localStorage.getItem("cukup.purchases.v1"),
    ]).toEqual(before);
  });

  it("without extras enterDemo keeps an empty demo schedule and no budget", () => {
    expect(enterDemo(demoProfile()).ok).toBe(true);
    expect(activeScheduleStore().get().saved).toEqual([]);
    expect(activeKitchenBudgetStore().get()).toBeNull();
  });

  it("every demo request is answered by the bundle (cost, needs, no-spend budget, one dish)", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    const profile = demoProfile();
    const slots = extras.schedule ?? [];
    const cost = await postScheduleCost(profile, slots);
    expect(cost.data.slots).toHaveLength(14);
    expect(cost.data.complete).toBe(true);
    expect((await postScheduleNeeds(profile, slots)).data.weeks.length).toBeGreaterThan(0);
    const remaining = await postBudgetRemaining(1300000, []);
    expect(rawInt(remaining.data.actual_spend)).toBe(0);
    expect(rawInt(remaining.data.remaining)).toBe(1300000);
    for (const id of household.favorite_recipe_ids) {
      const one = await postScheduleCost(profile, [{ date: "2026-11-02", meal: "siang", recipeId: id, portions: 1 }]);
      expect(one.data.slots).toHaveLength(1);
    }
  });
});

describe("Menu hari ini from the Saved_Schedule", () => {
  it("shows today's saved meals with the Engine estimate per cook", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    enterDemo(demoProfile(), extras);
    renderAt("/app", new Date(2026, 10, 3, 8, 0, 0), <Beranda />);
    const section = within(await screen.findByRole("region", { name: "Menu hari ini" }));
    const links = await section.findAllByRole("link", { name: "Lihat bahan" }, { timeout: 5000 });
    expect(links).toHaveLength(2);
    // Demo day is the first schedule day (2026-11-02), whatever the injected system date (Nov 3).
    expect(links[0]).toHaveAttribute("href", "/app/hidangan/telur_balado?portions=1&slot=2026-11-02:siang");
    // The full demo Saved_Schedule request, looked up by its exact key.
    const cost = bundleJson(fullKey()) as { slots: { date: string; cost: number }[] };
    const first = cost.slots.find((s) => s.date === "2026-11-02");
    expect(section.getAllByText(formatRupiah(rupiahFromApi(first?.cost ?? 0)), { exact: false }).length).toBeGreaterThan(0);
    expect(section.getAllByText(/1× porsi keluarga/)).toHaveLength(2);
  });

  it("demo slot shows the labelled demo-day menu regardless of the system date", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    enterDemo(demoProfile(), extras);
    renderAt("/app", new Date(2030, 4, 20, 8, 0, 0), <Beranda />);
    const section = within(await screen.findByRole("region", { name: "Menu hari ini" }));
    expect(await section.findAllByRole("link", { name: "Lihat bahan" }, { timeout: 5000 })).toHaveLength(2);
    expect(section.getByTestId("demo-day-label")).toHaveTextContent("Hari demo: Senin, 2 November 2026 (contoh)");
    expect(section.queryByTestId("today-empty")).toBeNull();
  });

  it("personal slot with a date outside the schedule still shows the empty state, no demo label", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    scheduleStore.set({ saved: extras.schedule ?? [], draft: null, savedAt: null });
    renderAt("/app", new Date(2026, 10, 20, 8, 0, 0), <Beranda />);
    expect(await screen.findByTestId("today-empty")).toBeInTheDocument();
    expect(screen.queryByTestId("demo-day-label")).toBeNull();
  });

  it("uses the active plan when there is no saved schedule", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    renderAt("/app", new Date(2026, 10, 1, 8, 0, 0), <Beranda />);
    const section = within(await screen.findByRole("region", { name: "Menu hari ini" }));
    expect((await section.findAllByText(/Masak ke-/, {}, { timeout: 5000 })).length).toBeGreaterThan(0);
  });
});

describe("static demo build and drafts", () => {
  it("shows the offline message for an unbundled draft and keeps Simpan jadwal unavailable", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    enterDemo(demoProfile(), extras);
    renderAt("/app/dapur", new Date(2026, 10, 3, 9, 0, 0));
    // Demo mode opens on the demo day (2026-11-02), not the injected system date.
    await screen.findByTestId("slot-2026-11-02-siang");
    expect(screen.getByTestId("dapur-demo-day")).toHaveTextContent("Hari demo: 2 November 2026 (contoh)");
    // The saved schedule itself is answered by the bundle (total read from the bundle, not hardcoded).
    const full = bundleJson(fullKey()) as { total: number };
    expect(await within(screen.getByTestId("num-plan")).findByText(formatRupiah(rupiahFromApi(full.total)), { exact: false })).toBeInTheDocument();

    // Two unsaved changes (one more portion in two slots): the bundle holds single-slot changes only.
    const [first, second] = screen.getAllByRole("button", { name: "Tambah porsi keluarga" });
    if (!first || !second) throw new Error("no portions buttons");
    await userEvent.click(first);
    await userEvent.click(second);
    const draft = activeScheduleStore().get().draft ?? [];
    expect(bundleIndex.entries[costKey(draft, extras.schedule)]).toBeUndefined();
    const bar = await screen.findByTestId("draft-bar");
    expect(await within(bar).findByRole("alert")).toHaveTextContent("Perlu koneksi untuk data ini.");
    expect(within(bar).queryByRole("button", { name: "Simpan jadwal" })).toBeNull();
    expect(activeScheduleStore().get().draft).not.toBeNull();
    expect(activeScheduleStore().get().saved).toHaveLength(14);
  });

  it("a single-slot swap shows the Engine draft impact from the bundle and saves offline", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    enterDemo(demoProfile(), extras);
    const saved = extras.schedule ?? [];
    renderAt("/app/dapur", new Date(2026, 10, 3, 9, 0, 0));
    const slot = await screen.findByTestId("slot-2026-11-02-siang");
    const before = bundleJson(fullKey()) as { total: number };
    expect(
      await within(screen.getByTestId("num-plan")).findByText(formatRupiah(rupiahFromApi(before.total)), { exact: false }),
    ).toBeInTheDocument();

    // "Ganti menu" on Monday lunch (telur_balado) -> sayur_lodeh, same portions.
    await userEvent.click(within(slot).getByRole("button", { name: /^Ganti menu/ }));
    const picker = await screen.findByTestId("dish-picker");
    await userEvent.click(await within(picker).findByTestId("pick-sayur_lodeh"));
    expect(screen.queryByTestId("dish-picker")).toBeNull();

    const draft = activeScheduleStore().get().draft ?? [];
    expect(draft.filter((s, i) => JSON.stringify(s) !== JSON.stringify(saved[i]))).toEqual([
      { date: "2026-11-02", meal: "siang", recipeId: "sayur_lodeh", portions: 1 },
    ]);
    // Expected values are the Engine responses stored in the bundle for exactly these requests.
    const impact = bundleJson(costKey(draft, saved)) as { total: number; compare_to_total: number };
    const after = bundleJson(costKey(draft)) as { total: number };
    expect(bundleIndex.entries[needsKey(draft)]).toBeDefined();
    expect(after.total).toBe(impact.total);

    const bar = await screen.findByTestId("draft-bar");
    const shown = await within(bar).findByTestId("draft-impact");
    expect(within(shown).getByText(formatRupiah(rupiahFromApi(impact.total)), { exact: false })).toBeInTheDocument();
    expect(
      within(shown).getByText(formatRupiah(rupiahFromApi(impact.compare_to_total)), { exact: false }),
    ).toBeInTheDocument();
    expect(within(bar).queryByRole("alert")).toBeNull();
    // The saved estimate does not move while the change is a draft.
    expect(within(screen.getByTestId("num-plan")).getByText(formatRupiah(rupiahFromApi(before.total)), { exact: false })).toBeInTheDocument();

    // "Simpan jadwal": the draft becomes the Saved_Schedule; cost and needs come from the bundle.
    await userEvent.click(within(bar).getByRole("button", { name: "Simpan jadwal" }));
    expect(screen.queryByTestId("draft-bar")).toBeNull();
    expect(activeScheduleStore().get().draft).toBeNull();
    expect(activeScheduleStore().get().saved).toEqual(draft);
    expect(
      await within(screen.getByTestId("num-plan")).findByText(formatRupiah(rupiahFromApi(after.total)), { exact: false }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Daftar kebutuhan diperbarui dari jadwal tersimpan.")).toBeInTheDocument();
    expect(screen.queryByText("Perlu koneksi untuk data ini.")).toBeNull();
  });
});
