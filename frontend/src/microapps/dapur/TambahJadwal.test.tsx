/**
 * spec buku-resep R6 (task 6): "Tambah ke jadwal" fills an empty slot or replaces a filled one in the
 * Draft_Schedule only, then opens Dapur > Jadwal on that day with the draft bar. The saved schedule
 * does not change until "Simpan jadwal".
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { AppRoutes } from "../../App";
import { ClockContext } from "../../app/clock";
import { configureApi, deltaBody } from "../../lib/api";
import { keyFor } from "../../lib/canonical";
import { formatRupiah } from "../../lib/format";
import { rupiahFromApi } from "../../lib/money";
import { demoHouseholdResponse } from "../../lib/schemas";
import { demoExtrasFromHousehold, enterDemo, exitDemo } from "../../state/demoSlot";
import { profileStore } from "../../state/profile";
import { demoScheduleStore, EMPTY_SCHEDULE, scheduleStore } from "../../state/schedule";
import { bundleJson, demoProfile, liveFetch, offlineFetch } from "../../test/bundle";

const costNow = (
  bundleJson(keyFor("POST", "/api/v1/dishes/telur_balado/delta", deltaBody(demoProfile()))) as {
    delta: { cost_now: number };
  }
).delta.cost_now;

function renderAt(route: string, now = new Date(2026, 10, 23, 9, 0, 0)) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ClockContext.Provider value={() => now}>
        <MemoryRouter initialEntries={[route]}>
          <AppRoutes />
        </MemoryRouter>
      </ClockContext.Provider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  exitDemo();
  scheduleStore.set(EMPTY_SCHEDULE);
  profileStore.set(null);
});

async function openSheet() {
  await userEvent.click(await screen.findByRole("button", { name: "Tambah ke jadwal" }));
  return screen.findByRole("dialog", { name: "Tambah ke jadwal" });
}

describe("Tambah ke jadwal in the offline demo", () => {
  function enter() {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    const demo = demoHouseholdResponse.parse(bundleJson("GET /api/v1/demo/household")).household;
    expect(enterDemo(demoProfile(), demoExtrasFromHousehold(demo)).ok).toBe(true);
  }

  it("shows the demo week, the Engine cost per cook and empty vs replace per meal", async () => {
    enter();
    renderAt("/app/hidangan/telur_balado");
    const sheet = await openSheet();
    expect(await within(sheet).findByTestId("tambah-sub")).toHaveTextContent(
      `Telur Balado · ${formatRupiah(rupiahFromApi(costNow))} sekali masak`,
    );
    expect(sheet).toHaveTextContent("Hari · minggu 2\u20138 November 2026 (contoh)");
    expect(sheet.querySelectorAll("[data-testid^='tambah-day-']")).toHaveLength(7);
    expect(within(sheet).getByTestId("tambah-day-2026-11-02")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(within(sheet).getByRole("button", { name: "Selasa 3 November 2026" }));
    expect(within(sheet).getByRole("button", { name: "Selasa 3 November 2026" })).toHaveAttribute("aria-pressed", "true");
    expect(within(sheet).getByText("Waktu makan · Selasa 3 November")).toBeInTheDocument();
    expect(await within(sheet).findByTestId("tambah-meal-pagi")).toHaveTextContent("Masih kosong · diisi Telur Balado");
    expect(within(sheet).getByTestId("tambah-meal-siang")).toHaveTextContent("Sayur Asam · akan diganti");
    expect(within(sheet).getByTestId("tambah-meal-malam")).toHaveTextContent("Ayam Goreng Bumbu Kuning · akan diganti");
    // First empty meal is preselected.
    expect(within(within(sheet).getByTestId("tambah-meal-pagi")).getByRole("radio")).toBeChecked();
    expect(sheet).toHaveTextContent("Masuk sebagai draf.");
  });

  it("fills the empty slot in the draft only and opens Jadwal on that day with the draft bar", async () => {
    enter();
    const savedBefore = demoScheduleStore.get().saved;
    renderAt("/app/hidangan/telur_balado");
    const sheet = await openSheet();
    await userEvent.click(within(sheet).getByRole("button", { name: "Selasa 3 November 2026" }));
    await userEvent.click(within(sheet).getByRole("button", { name: "Masukkan ke draf · lihat jadwal" }));

    expect(await screen.findByTestId("dapur-numbers")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Jadwal" })).toHaveAttribute("aria-selected", "true");
    expect(document.getElementById("day-2026-11-03")).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByTestId("draft-bar")).toBeInTheDocument();
    const state = demoScheduleStore.get();
    expect(state.saved).toEqual(savedBefore);
    expect(state.draft).toContainEqual({ date: "2026-11-03", meal: "pagi", recipeId: "telur_balado", portions: 1 });
    expect(state.draft).toHaveLength(savedBefore.length + 1);
    // The bundled single-slot fill answers the draft impact: no offline message.
    expect(screen.queryByText("Perlu koneksi untuk data ini.")).toBeNull();
  });
});

describe("Tambah ke jadwal for a personal profile", () => {
  it("replaces a filled slot, keeps its portions, leaves the saved schedule alone; Escape closes", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
    const saved = [{ date: "2026-11-24", meal: "siang" as const, recipeId: "sayur_asam", portions: 3 }];
    scheduleStore.set({ saved, draft: null, savedAt: "2026-11-23T02:00:00.000Z" });
    renderAt("/app/hidangan/telur_balado");

    let sheet = await openSheet();
    expect(sheet).toHaveTextContent("Hari · minggu 23\u201329 November 2026");
    expect(sheet).not.toHaveTextContent("(contoh)");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Tambah ke jadwal" })).toHaveFocus();

    sheet = await openSheet();
    await userEvent.click(within(sheet).getByRole("button", { name: "Selasa 24 November 2026" }));
    const siang = within(sheet).getByTestId("tambah-meal-siang");
    expect(await within(siang).findByText("Sayur Asam · akan diganti")).toBeInTheDocument();
    await userEvent.click(within(siang).getByRole("radio"));
    await userEvent.click(within(sheet).getByRole("button", { name: "Masukkan ke draf · lihat jadwal" }));

    expect(await screen.findByTestId("draft-bar")).toBeInTheDocument();
    const state = scheduleStore.get();
    expect(state.saved).toEqual(saved);
    expect(state.draft).toEqual([{ date: "2026-11-24", meal: "siang", recipeId: "telur_balado", portions: 3 }]);
    expect(document.getElementById("day-2026-11-24")).toHaveAttribute("aria-selected", "true");
  });
});
