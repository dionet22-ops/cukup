import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { AppRoutes } from "../../App";
import { ClockContext } from "../../app/clock";
import { configureApi } from "../../lib/api";
import { kitchenBudgetStore } from "../../state/kitchenBudget";
import { profileStore } from "../../state/profile";
import { purchasesStore } from "../../state/purchases";
import { scheduleStore } from "../../state/schedule";
import { demoProfile, liveFetch } from "../../test/bundle";

const META = { currency: "IDR", province: "nasional", period: "2026-11", price_snapshot_id: "snap-1" };
const SLOT = { date: "2026-11-23", meal: "siang" as const, recipeId: "telur_balado", portions: 2 };

const costBody = (total: number, complete = true) => ({
  ...META,
  slots: [
    {
      date: SLOT.date,
      meal: SLOT.meal,
      recipe_id: SLOT.recipeId,
      portions: SLOT.portions,
      cost: total,
      complete,
      missing_commodity_ids: complete ? [] : ["telur"],
    },
  ],
  total,
  complete,
  missing_commodity_ids: complete ? [] : ["telur"],
});

interface Mock {
  /** Total the fake Engine returns for /schedule/cost. */
  costTotal?: number;
  /** Fake Engine for /budget/remaining: actual spend and remaining it returns. */
  actualSpend?: number;
  remaining?: number;
  failCost?: boolean;
  failRemaining?: boolean;
}

function setup(mock: Mock = {}) {
  const remainingBodies: Record<string, unknown>[] = [];
  const bundle = liveFetch();
  configureApi({
    offlineOnly: false,
    fetch: async (url, init) => {
      if (url.endsWith("/schedule/cost")) {
        if (mock.failCost) return new Response("{}", { status: 500 });
        return new Response(JSON.stringify(costBody(mock.costTotal ?? 0)), { status: 200 });
      }
      if (url.endsWith("/budget/remaining")) {
        remainingBodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
        if (mock.failRemaining) return new Response("{}", { status: 500 });
        return new Response(
          JSON.stringify({
            currency: "IDR",
            price_snapshot_id: null,
            budget: 0,
            actual_spend: mock.actualSpend ?? 0,
            remaining: mock.remaining ?? 0,
          }),
          { status: 200 },
        );
      }
      return bundle(url, init);
    },
  });
  profileStore.set(demoProfile());
  return { remainingBodies };
}

function renderDapur() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ClockContext.Provider value={() => new Date(2026, 10, 23, 9, 0, 0)}>
        <MemoryRouter initialEntries={["/app/dapur?tab=jadwal"]}>
          <AppRoutes />
        </MemoryRouter>
      </ClockContext.Provider>
    </QueryClientProvider>,
  );
}

describe("Dapur budget and the three numbers", () => {
  it("without a budget shows the set-budget card, keeps the calendar and menus, and hides Sisa anggaran", async () => {
    setup();
    renderDapur();
    expect(await screen.findByRole("heading", { name: "Atur anggaran dapur" })).toBeInTheDocument();
    expect(screen.getByTestId("num-budget")).toHaveTextContent("Belum diatur");
    expect(screen.queryByTestId("num-remaining")).toBeNull();
    expect(screen.queryByText("Sisa anggaran")).toBeNull();
    expect(screen.getByTestId("week-calendar")).toBeInTheDocument();
    expect(screen.getByTestId("slot-2026-11-23-pagi")).toBeInTheDocument();
  });

  it("saves a budget as integer rupiah and then shows Sisa anggaran from the Engine", async () => {
    const { remainingBodies } = setup({ remaining: 3000000 });
    renderDapur();
    await userEvent.type(await screen.findByLabelText("Anggaran dapur (Rp)"), "3.000.000");
    await userEvent.click(screen.getByRole("button", { name: "Simpan anggaran" }));

    expect(await screen.findByTestId("num-budget")).toHaveTextContent("Rp 3.000.000");
    expect(kitchenBudgetStore.get()?.amountRp).toBe(3000000);
    expect(screen.queryByRole("heading", { name: "Atur anggaran dapur" })).toBeNull();
    expect(await screen.findByTestId("num-remaining")).toHaveTextContent("Rp 3.000.000");
    expect(remainingBodies[0]).toEqual({ budget: 3000000, purchases: [] });
  });

  it.each(["abc", "-5", "1,5", "12.5x"])("rejects the budget input %s and keeps what was typed", async (input) => {
    setup();
    renderDapur();
    const field = await screen.findByLabelText("Anggaran dapur (Rp)");
    await userEvent.type(field, input);
    await userEvent.click(screen.getByRole("button", { name: "Simpan anggaran" }));
    expect(await screen.findByText("Isi rupiah bulat, 0 atau lebih.")).toBeInTheDocument();
    expect(kitchenBudgetStore.get()).toBeNull();
    expect(field).toHaveValue(input);
  });

  it("shows Anggaran, Estimasi rencana and Pengeluaran aktual as three separate labelled cells", async () => {
    setup({ costTotal: 83328, actualSpend: 125000, remaining: 2875000 });
    kitchenBudgetStore.set({ periodStart: "2026-11-01", amountRp: 3000000 });
    scheduleStore.set({ saved: [SLOT], draft: null, savedAt: null });
    purchasesStore.set([{ id: "p1", date: "2026-11-20", amountRp: 125000 }]);
    renderDapur();

    const budget = screen.getByTestId("num-budget");
    const plan = screen.getByTestId("num-plan");
    const actual = screen.getByTestId("num-actual");
    expect(new Set([budget, plan, actual]).size).toBe(3);
    expect(within(budget).getByText("Anggaran")).toBeInTheDocument();
    expect(within(plan).getByText("Estimasi jadwal tersimpan")).toBeInTheDocument();
    expect(within(actual).getByText("Pengeluaran aktual")).toBeInTheDocument();

    expect(budget).toHaveTextContent("Rp 3.000.000");
    expect(await within(plan).findByText("Rp 83.328")).toBeInTheDocument();
    expect(plan).toHaveTextContent("1 kali masak, total 2× porsi keluarga");
    expect(await within(actual).findByText("Rp 125.000")).toBeInTheDocument();
    expect(actual).toHaveTextContent("1 catatan belanja");
    expect(await within(screen.getByTestId("num-remaining")).findByText("Rp 2.875.000")).toBeInTheDocument();
    // The saved schedule estimate is not subtracted and no monthly projection is shown.
    expect(
      screen.getByText("Anggaran dikurangi pengeluaran aktual. Estimasi jadwal tersimpan tidak ikut dikurangkan."),
    ).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("Rp 333.312");
  });

  it('shows "Belum ada catatan" when no purchase was recorded', async () => {
    setup();
    kitchenBudgetStore.set({ periodStart: "2026-11-01", amountRp: 1000000 });
    renderDapur();
    expect(await screen.findByTestId("num-actual")).toHaveTextContent("Belum ada catatan");
  });

  it("shows Pengeluaran aktual from the Engine without a budget, but no Sisa anggaran", async () => {
    setup({ actualSpend: 70000 });
    purchasesStore.set([{ id: "p1", date: "2026-11-20", amountRp: 70000 }]);
    renderDapur();
    expect(await within(await screen.findByTestId("num-actual")).findByText("Rp 70.000")).toBeInTheDocument();
    expect(screen.queryByTestId("num-remaining")).toBeNull();
  });

  it("records a purchase and sends the amounts to the Engine for the sum", async () => {
    const { remainingBodies } = setup({ actualSpend: 50000, remaining: 950000 });
    kitchenBudgetStore.set({ periodStart: "2026-11-01", amountRp: 1000000 });
    renderDapur();
    await userEvent.type(await screen.findByLabelText("Jumlah belanja (Rp)"), "50000");
    await userEvent.click(screen.getByRole("button", { name: "Catat belanja" }));

    expect(purchasesStore.get()).toHaveLength(1);
    expect(purchasesStore.get()[0]).toMatchObject({ date: "2026-11-23", amountRp: 50000 });
    expect(await within(screen.getByTestId("num-actual")).findByText("Rp 50.000")).toBeInTheDocument();
    expect(remainingBodies.at(-1)).toEqual({ budget: 1000000, purchases: [50000] });
  });

  it("rejects a negative purchase amount with an inline error", async () => {
    setup();
    renderDapur();
    await userEvent.type(await screen.findByLabelText("Jumlah belanja (Rp)"), "-100");
    await userEvent.click(screen.getByRole("button", { name: "Catat belanja" }));
    expect(await screen.findByText("Isi rupiah bulat, 0 atau lebih.")).toBeInTheDocument();
    expect(purchasesStore.get()).toEqual([]);
  });

  it("shows an error with retry when the Engine request fails, without inventing a number", async () => {
    setup({ failCost: true });
    scheduleStore.set({ saved: [SLOT], draft: null, savedAt: null });
    renderDapur();
    const alert = await within(screen.getByTestId("num-plan")).findByRole("alert");
    expect(alert).toBeInTheDocument();
    expect(within(alert).getByRole("button", { name: "Coba lagi" })).toBeInTheDocument();
    expect(screen.getByTestId("num-plan")).not.toHaveTextContent("Rp 0");
  });

  it("shows an error when /budget/remaining fails", async () => {
    setup({ failRemaining: true });
    kitchenBudgetStore.set({ periodStart: "2026-11-01", amountRp: 1000000 });
    renderDapur();
    expect(await within(await screen.findByTestId("num-remaining")).findByRole("alert")).toBeInTheDocument();
  });

  it("shows the Engine incomplete label instead of a value for an unpriced slot", async () => {
    configureApi({
      offlineOnly: false,
      fetch: async () => new Response(JSON.stringify(costBody(0, false)), { status: 200 }),
    });
    profileStore.set(demoProfile());
    scheduleStore.set({ saved: [SLOT], draft: null, savedAt: null });
    renderDapur();
    expect(await within(screen.getByTestId("num-plan")).findByText("Estimasi belum lengkap")).toBeInTheDocument();
  });
});

describe("Dapur week calendar", () => {
  it("marks the selected chip and today, and moves with the arrow keys", async () => {
    setup();
    renderDapur();
    const tabs = within(await screen.findByTestId("week-calendar")).getAllByRole("tab");
    expect(tabs).toHaveLength(7);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveAttribute("aria-current", "date");
    expect(tabs[1]).not.toHaveAttribute("aria-current");
    for (const chip of tabs) expect(chip.className).toContain("min-h-[60px]");

    tabs[0]!.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveAttribute("aria-selected", "false");
    expect(tabs[1]).toHaveFocus();
    expect(screen.getByTestId("slot-2026-11-24-pagi")).toBeInTheDocument();
  });

  it("keeps the weekday when changing week", async () => {
    setup();
    renderDapur();
    const calendar = await screen.findByTestId("week-calendar");
    await userEvent.click(within(calendar).getAllByRole("tab")[2]!);
    await userEvent.click(within(calendar).getByRole("button", { name: "Minggu berikutnya" }));
    const tabs = within(calendar).getAllByRole("tab");
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");
    expect(tabs[2]).toHaveAttribute("id", "day-2026-12-02");
    expect(tabs[0]).toHaveAttribute("id", "day-2026-11-30");
    await userEvent.click(within(calendar).getByRole("button", { name: "Minggu sebelumnya" }));
    expect(within(calendar).getAllByRole("tab")[2]).toHaveAttribute("id", "day-2026-11-25");
  });

  it("shows the month grid with Monday-first weeks and selects a day from it", async () => {
    setup();
    renderDapur();
    await userEvent.click(await screen.findByRole("button", { name: "Lihat bulan" }));
    const grid = screen.getByTestId("month-grid");
    // November 2026 starts on a Sunday: six Monday-first weeks, 26 October to 6 December.
    expect(within(grid).getAllByRole("button")).toHaveLength(42);
    await userEvent.click(within(grid).getByRole("button", { name: /^3 November 2026/ }));
    expect(screen.getByTestId("slot-2026-11-03-malam")).toBeInTheDocument();
  });

  it("shows a saved slot with its dish and the Engine estimate on the selected day", async () => {
    setup({ costTotal: 83328 });
    scheduleStore.set({ saved: [SLOT], draft: null, savedAt: null });
    renderDapur();
    const slot = await screen.findByTestId("slot-2026-11-23-siang");
    expect(await within(slot).findByText("Rp 83.328")).toBeInTheDocument();
    expect(slot).toHaveTextContent("2× porsi keluarga");
    expect(screen.queryByText("Belum ada menu di minggu ini.")).toBeNull();
  });

  it("shows the empty week state when nothing is saved", async () => {
    setup();
    renderDapur();
    expect(await screen.findByText("Belum ada menu di minggu ini.")).toBeInTheDocument();
  });
});

describe("Dapur secondary tab", () => {
  it('keeps the former Bulan ini content under "Harga & tukar"', async () => {
    setup();
    renderDapur();
    await userEvent.click(await screen.findByRole("tab", { name: "Harga & tukar" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Biaya menu bulan ini" })).toBeInTheDocument();
    expect(await screen.findByTestId("dish-telur_balado")).toBeInTheDocument();
  });
});
