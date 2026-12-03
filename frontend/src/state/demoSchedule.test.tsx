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
import { translate } from "../i18n";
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
    renderAt("/app/dapur?tab=jadwal", new Date(2026, 10, 3, 9, 0, 0));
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
    renderAt("/app/dapur?tab=jadwal", new Date(2026, 10, 3, 9, 0, 0));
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

describe("static demo build: filling an empty slot", () => {
  it('"Pilih dari Buku Resep" on an empty Pagi slot shows the Engine draft impact from the bundle and saves offline', async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    enterDemo(demoProfile(), extras);
    const saved = extras.schedule ?? [];
    renderAt("/app/dapur?tab=jadwal", new Date(2026, 10, 3, 9, 0, 0));
    const empty = await screen.findByTestId("slot-2026-11-02-pagi");
    const before = bundleJson(fullKey()) as { total: number };
    expect(
      await within(screen.getByTestId("num-plan")).findByText(formatRupiah(rupiahFromApi(before.total)), { exact: false }),
    ).toBeInTheDocument();

    // The empty slot opens the Resep tab in pick mode; the recipe grid comes from the bundle too.
    await userEvent.click(within(empty).getByRole("link", { name: /^Pilih dari Buku Resep/ }));
    await userEvent.click(await screen.findByTestId("resep-card-sayur_asam"));
    expect(screen.queryByTestId("resep-pick-banner")).toBeNull();

    const draft = activeScheduleStore().get().draft ?? [];
    expect(draft).toHaveLength(15);
    expect(draft.filter((s) => !saved.some((o) => JSON.stringify(o) === JSON.stringify(s)))).toEqual([
      { date: "2026-11-02", meal: "pagi", recipeId: "sayur_asam", portions: 1 },
    ]);
    // Expected values are the Engine responses stored in the bundle for exactly these requests.
    const impact = bundleJson(costKey(draft, saved)) as { total: number; compare_to_total: number };
    const after = bundleJson(costKey(draft)) as { total: number };
    expect(bundleIndex.entries[needsKey(draft)]).toBeDefined();
    expect(after.total).toBe(impact.total);

    const bar = await screen.findByTestId("draft-bar");
    const shown = await within(bar).findByTestId("draft-impact");
    expect(within(shown).getByText(formatRupiah(rupiahFromApi(impact.total)), { exact: false })).toBeInTheDocument();
    expect(within(bar).queryByRole("alert")).toBeNull();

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

  it("every empty slot of the demo week x every dish has its draft impact, cost and needs in the bundle", async () => {
    const saved = extras.schedule ?? [];
    const recipes = (bundleJson("GET /api/v1/recipes") as { recipes: { id: string }[] }).recipes;
    const filled = new Set(saved.map((s) => `${s.date}:${s.meal}`));
    const dates = [...new Set(saved.map((s) => s.date))];
    let checked = 0;
    for (const date of dates) {
      for (const meal of ["pagi", "siang", "malam"] as const) {
        if (filled.has(`${date}:${meal}`)) continue;
        for (const r of recipes) {
          const draft = [...saved, { date, meal, recipeId: r.id, portions: 1 }].sort(
            (a, b) => a.date.localeCompare(b.date) || ["pagi", "siang", "malam"].indexOf(a.meal) - ["pagi", "siang", "malam"].indexOf(b.meal),
          );
          expect(bundleIndex.entries[costKey(draft, saved)], `${date} ${meal} ${r.id} impact`).toBeDefined();
          expect(bundleIndex.entries[costKey(draft)], `${date} ${meal} ${r.id} cost`).toBeDefined();
          expect(bundleIndex.entries[needsKey(draft)], `${date} ${meal} ${r.id} needs`).toBeDefined();
          checked += 1;
        }
      }
    }
    expect(checked).toBe(7 * recipes.length);
  });
});

describe("static demo build: free-form entries show a calm note", () => {
  it("Tunda: a new wish is saved and the demo note replaces the offline error box", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    enterDemo(demoProfile(), extras);
    renderAt("/app/tunda", new Date(2026, 10, 3, 9, 0, 0));
    await userEvent.type(await screen.findByLabelText("Nama barang"), "Sepatu lari");
    await userEvent.type(screen.getByLabelText("Harga (Rp)"), "1250000");
    await userEvent.click(screen.getByRole("button", { name: "Tambah" }));

    const note = await screen.findByTestId("tunda-demo-note");
    expect(note).toHaveTextContent(
      "Mode demo: jam kerja untuk barang baru dihitung mesin Cukup saat aplikasi terhubung ke server. Barangnya tetap tersimpan.",
    );
    expect(note).toHaveAttribute("role", "status");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button", { name: "Coba lagi" })).toBeNull();
    expect(screen.getByText("Sepatu lari")).toBeInTheDocument();
    expect(translate("en", "tunda.demoNote")).toBe(
      "Demo mode: hours of work for a new item are calculated by the Cukup engine when the app is connected. The item is still saved.",
    );
  });

  it("Tunda: a personal profile without a connection keeps the offline error box", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    profileStore.set(demoProfile());
    renderAt("/app/tunda", new Date(2026, 10, 3, 9, 0, 0));
    await userEvent.type(await screen.findByLabelText("Nama barang"), "Sepatu lari");
    await userEvent.type(screen.getByLabelText("Harga (Rp)"), "1250000");
    await userEvent.click(screen.getByRole("button", { name: "Tambah" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Perlu koneksi untuk data ini.");
    expect(screen.queryByTestId("tunda-demo-note")).toBeNull();
  });

  it("Catat belanja: a typed amount is saved and the demo note replaces the offline error boxes", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    enterDemo(demoProfile(), extras);
    renderAt("/app/dapur?tab=jadwal", new Date(2026, 10, 3, 9, 0, 0));
    await screen.findByTestId("slot-2026-11-02-siang");
    await userEvent.type(screen.getByLabelText("Jumlah belanja (Rp)"), "123456");
    await userEvent.click(screen.getByRole("button", { name: "Catat belanja" }));

    expect(activePurchasesStore().get().map((p) => p.amountRp)).toEqual([123456]);
    const note = await screen.findByTestId("dapur-demo-note");
    expect(note).toHaveTextContent(
      "Mode demo: catatan tersimpan di perangkat ini. Sisa anggaran dihitung mesin Cukup saat aplikasi terhubung ke server.",
    );
    const numbers = screen.getByTestId("dapur-numbers");
    expect(within(numbers).queryByRole("alert")).toBeNull();
    expect(within(numbers).queryByRole("button", { name: "Coba lagi" })).toBeNull();
    expect(translate("en", "dapur.purchase.demoNote")).toBe(
      "Demo mode: the record is saved on this device. The remaining budget is calculated by the Cukup engine when the app is connected.",
    );
  });

  it("Catat belanja: a personal profile without a connection keeps the offline error box", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    profileStore.set(demoProfile());
    kitchenBudgetStore.set({ periodStart: "2026-11-01", amountRp: 1300000 });
    renderAt("/app/dapur?tab=jadwal", new Date(2026, 10, 3, 9, 0, 0));
    await userEvent.type(await screen.findByLabelText("Jumlah belanja (Rp)"), "123456");
    await userEvent.click(screen.getByRole("button", { name: "Catat belanja" }));
    const numbers = screen.getByTestId("dapur-numbers");
    expect((await within(numbers).findAllByRole("alert"))[0]).toHaveTextContent("Perlu koneksi untuk data ini.");
    expect(screen.queryByTestId("dapur-demo-note")).toBeNull();
  });
});
