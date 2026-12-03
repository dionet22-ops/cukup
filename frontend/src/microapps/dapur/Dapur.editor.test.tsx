/** superapp-v1 task 2.8: slot cards, dish picker, portions, draft bar, copy last week. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { AppRoutes } from "../../App";
import { ClockContext } from "../../app/clock";
import { configureApi } from "../../lib/api";
import { profileStore } from "../../state/profile";
import { type ScheduleSlot, scheduleStore } from "../../state/schedule";
import { demoProfile, liveFetch } from "../../test/bundle";

const META = { currency: "IDR", province: "nasional", period: "2026-11", price_snapshot_id: "snap-1" };
const SLOT: ScheduleSlot = { date: "2026-11-23", meal: "siang", recipeId: "telur_balado", portions: 2 };
const LAST_WEEK: ScheduleSlot = { date: "2026-11-16", meal: "siang", recipeId: "telur_balado", portions: 3 };

interface Mock {
  /** Recipe ids the fake Engine reports with a missing price. */
  missing?: string[];
  failDraft?: boolean;
}

type ReqSlot = { date: string; meal: string; recipe_id: string; portions: number };

/** Fake Engine for /schedule/cost: 10.000 per portion, a missing price is flagged and never summed. */
function fakeCost(slots: ReqSlot[], missing: Set<string>) {
  const out = slots.map((s) => {
    const miss = missing.has(s.recipe_id);
    return {
      ...s,
      cost: miss ? 0 : 10000 * s.portions,
      complete: !miss,
      missing_commodity_ids: miss ? ["telur"] : [],
    };
  });
  return {
    slots: out,
    total: out.reduce((n, s) => n + s.cost, 0),
    complete: out.every((s) => s.complete),
    missing_commodity_ids: out.some((s) => !s.complete) ? ["telur"] : [],
  };
}

function setup(mock: Mock = {}) {
  const missing = new Set(mock.missing ?? []);
  const bundle = liveFetch();
  configureApi({
    offlineOnly: false,
    fetch: async (url, init) => {
      if (url.endsWith("/schedule/cost")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as { slots: ReqSlot[]; compare_to?: ReqSlot[] };
        if (body.compare_to && mock.failDraft) return new Response("{}", { status: 500 });
        const main = fakeCost(body.slots, missing);
        const extra: Record<string, unknown> = {};
        if (body.compare_to) {
          const cmp = fakeCost(body.compare_to, missing);
          extra.compare_to_total = cmp.total;
          extra.compare_to_complete = cmp.complete;
          extra.delta = main.total - cmp.total;
        }
        return new Response(JSON.stringify({ ...META, ...main, ...extra }), { status: 200 });
      }
      if (url.endsWith("/budget/remaining")) {
        return new Response(
          JSON.stringify({ currency: "IDR", price_snapshot_id: null, budget: 0, actual_spend: 0, remaining: 0 }),
          { status: 200 },
        );
      }
      return bundle(url, init);
    },
  });
  profileStore.set(demoProfile());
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

const saveSchedule = (saved: ScheduleSlot[]) => scheduleStore.set({ saved, draft: null, savedAt: null });

describe("SlotCard states", () => {
  it("filled: dish, portions, Engine estimate, Lihat bahan link and Ganti menu", async () => {
    setup();
    saveSchedule([SLOT]);
    renderDapur();
    const slot = await screen.findByTestId("slot-2026-11-23-siang");
    expect(await within(slot).findByText("Telur Balado")).toBeInTheDocument();
    expect(within(slot).getByTestId("portions-value")).toHaveTextContent("2× porsi keluarga");
    expect(await within(slot).findByText("Rp 20.000")).toBeInTheDocument();
    const link = within(slot).getByRole("link", { name: /^Lihat resep/ });
    expect(link).toHaveAttribute("href", "/app/hidangan/telur_balado?portions=2&slot=2026-11-23:siang");
    expect(within(slot).getByRole("button", { name: /^Ganti menu/ })).toBeInTheDocument();
  });

  it('empty: a dashed card with "Pilih dari Buku Resep" that opens the Resep tab in pick mode', async () => {
    setup();
    renderDapur();
    const slot = await screen.findByTestId("slot-2026-11-23-pagi");
    const link = within(slot).getByRole("link", { name: /^Pilih dari Buku Resep/ });
    expect(link).toHaveTextContent("Pilih dari Buku Resep");
    expect(link).toHaveAttribute("href", "/app/dapur?tab=resep&pick=2026-11-23:pagi");
    expect(within(slot).queryByRole("link", { name: /^Lihat resep/ })).toBeNull();
    expect(within(slot).queryByRole("button")).toBeNull();
  });

  it('incomplete: shows "Estimasi belum lengkap" and never zero', async () => {
    setup({ missing: ["telur_balado"] });
    saveSchedule([SLOT]);
    renderDapur();
    const slot = await screen.findByTestId("slot-2026-11-23-siang");
    expect(await within(slot).findByText("Estimasi belum lengkap")).toBeInTheDocument();
    expect(slot).not.toHaveTextContent("Rp 0");
    expect(slot).not.toHaveTextContent("Rp\u00A00");
  });
});

describe("empty week actions", () => {
  it('offers "Pilih menu" and "Salin minggu lalu" when the week has no menu', async () => {
    setup();
    renderDapur();
    await screen.findByText("Belum ada menu di minggu ini.");
    expect(screen.getByRole("button", { name: "Salin minggu lalu" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Pilih menu" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });
});

describe("pick mode from an empty slot", () => {
  it("opens the Resep tab for that slot, fills the draft with the chosen recipe and returns to Jadwal", async () => {
    setup();
    renderDapur();
    await userEvent.click(await screen.findByRole("link", { name: "Pilih dari Buku Resep, Pagi" }));
    expect(await screen.findByTestId("resep-pick-banner")).toHaveTextContent("Memilih resep untuk Pagi, Senin, 23 November");
    await userEvent.click(await screen.findByTestId("resep-card-ayam_goreng_bumbu_kuning"));

    expect(await screen.findByTestId("day-view")).toBeInTheDocument();
    expect(scheduleStore.get().draft).toEqual([
      { date: "2026-11-23", meal: "pagi", recipeId: "ayam_goreng_bumbu_kuning", portions: 1 },
    ]);
    expect(scheduleStore.get().saved).toEqual([]);
    expect(within(screen.getByTestId("slot-2026-11-23-pagi")).getByText("Ayam Goreng Bumbu Kuning")).toBeInTheDocument();
    expect(screen.getByTestId("draft-bar")).toBeInTheDocument();
  });

  it("Batal goes back to Jadwal and leaves the schedule alone", async () => {
    setup();
    renderDapur();
    await userEvent.click(await screen.findByRole("link", { name: "Pilih dari Buku Resep, Malam" }));
    await userEvent.click(await screen.findByRole("link", { name: "Batal" }));
    expect(await screen.findByTestId("day-view")).toBeInTheDocument();
    expect(scheduleStore.get().draft).toBeNull();
  });
});

describe("dish picker", () => {
  it("selects a dish into the draft of the slot and closes", async () => {
    setup();
    saveSchedule([SLOT]);
    renderDapur();
    await userEvent.click(await screen.findByRole("button", { name: /^Ganti menu/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("searchbox")).toHaveFocus();
    await userEvent.click(await within(dialog).findByTestId("pick-ayam_goreng_bumbu_kuning"));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(scheduleStore.get().draft).toEqual([{ ...SLOT, recipeId: "ayam_goreng_bumbu_kuning" }]);
    expect(scheduleStore.get().saved).toEqual([SLOT]);
    expect(within(screen.getByTestId("slot-2026-11-23-siang")).getByText("Ayam Goreng Bumbu Kuning")).toBeInTheDocument();
  });

  it("closes on Escape and returns focus to the opener", async () => {
    setup();
    saveSchedule([SLOT]);
    renderDapur();
    const opener = await screen.findByRole("button", { name: /^Ganti menu/ });
    opener.focus();
    await userEvent.click(opener);
    await screen.findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
    expect(scheduleStore.get().draft).toBeNull();
  });

  it("keeps the portions of a slot when its dish is changed", async () => {
    setup();
    saveSchedule([SLOT]);
    renderDapur();
    await userEvent.click(await screen.findByRole("button", { name: /^Ganti menu/ }));
    await userEvent.click(await screen.findByTestId("pick-ayam_goreng_bumbu_kuning"));
    expect(scheduleStore.get().draft).toEqual([{ ...SLOT, recipeId: "ayam_goreng_bumbu_kuning" }]);
  });
});

describe("portions control", () => {
  it("stays within 1..20 and has 44 px targets", async () => {
    setup();
    saveSchedule([{ ...SLOT, portions: 1 }]);
    renderDapur();
    const slot = await screen.findByTestId("slot-2026-11-23-siang");
    const less = within(slot).getByRole("button", { name: "Kurangi porsi keluarga" });
    const more = within(slot).getByRole("button", { name: "Tambah porsi keluarga" });
    expect(less).toBeDisabled();
    for (const b of [less, more]) {
      expect(b.className).toContain("min-h-11");
      expect(b.className).toContain("min-w-11");
    }
    await userEvent.click(more);
    expect(within(slot).getByTestId("portions-value")).toHaveTextContent("2× porsi keluarga");
    expect(less).toBeEnabled();
  });

  it("disables the increase at 20", async () => {
    setup();
    saveSchedule([{ ...SLOT, portions: 20 }]);
    renderDapur();
    const slot = await screen.findByTestId("slot-2026-11-23-siang");
    expect(within(slot).getByRole("button", { name: "Tambah porsi keluarga" })).toBeDisabled();
    expect(within(slot).getByRole("button", { name: "Kurangi porsi keluarga" })).toBeEnabled();
  });
});

describe("draft editor", () => {
  it("does not touch the saved schedule or the top totals until Simpan jadwal", async () => {
    setup();
    saveSchedule([SLOT]);
    renderDapur();
    const plan = screen.getByTestId("num-plan");
    expect(await within(plan).findByText("Rp 20.000")).toBeInTheDocument();

    await userEvent.click(await screen.findByRole("button", { name: "Tambah porsi keluarga" }));

    expect(scheduleStore.get().saved).toEqual([SLOT]);
    expect(scheduleStore.get().draft?.[0]?.portions).toBe(3);
    const bar = await screen.findByTestId("draft-bar");
    expect(bar).toHaveTextContent("Perubahan belum disimpan");
    // Top totals still show the saved schedule (2 portions), the slot shows the draft estimate.
    expect(plan).toHaveTextContent("Rp 20.000");
    expect(plan).toHaveTextContent("1 kali masak, total 2× porsi keluarga");
    const impact = await within(bar).findByTestId("draft-impact");
    expect(impact).toHaveTextContent("Rp 30.000");
    expect(impact).toHaveTextContent("Rp 20.000");
    expect(impact).toHaveTextContent("10.000");
    expect(await within(screen.getByTestId("slot-2026-11-23-siang")).findByText("Rp 30.000")).toBeInTheDocument();

    await userEvent.click(within(bar).getByRole("button", { name: "Simpan jadwal" }));
    expect(scheduleStore.get().saved).toEqual([{ ...SLOT, portions: 3 }]);
    expect(scheduleStore.get().draft).toBeNull();
    expect(screen.queryByTestId("draft-bar")).toBeNull();
    expect(await within(screen.getByTestId("num-plan")).findByText("Rp 30.000")).toBeInTheDocument();
  });

  it("discards the draft and restores the saved view", async () => {
    setup();
    saveSchedule([SLOT]);
    renderDapur();
    await userEvent.click(await screen.findByRole("button", { name: "Tambah porsi keluarga" }));
    await userEvent.click(await screen.findByRole("button", { name: "Buang perubahan" }));
    expect(scheduleStore.get().draft).toBeNull();
    expect(scheduleStore.get().saved).toEqual([SLOT]);
    expect(screen.queryByTestId("draft-bar")).toBeNull();
    expect(within(screen.getByTestId("slot-2026-11-23-siang")).getByTestId("portions-value")).toHaveTextContent("2× porsi keluarga");
  });

  it("copies last week into the draft only", async () => {
    setup();
    saveSchedule([LAST_WEEK]);
    renderDapur();
    await userEvent.click(await screen.findByRole("button", { name: "Salin minggu lalu" }));
    expect(scheduleStore.get().draft).toEqual([LAST_WEEK, { ...LAST_WEEK, date: "2026-11-23" }]);
    expect(scheduleStore.get().saved).toEqual([LAST_WEEK]);
    expect(await screen.findByTestId("draft-bar")).toBeInTheDocument();
  });

  it("says so when last week has no menu and creates no draft", async () => {
    setup();
    renderDapur();
    await userEvent.click(await screen.findByRole("button", { name: "Salin minggu lalu" }));
    expect(await screen.findByText("Minggu lalu belum punya menu, jadi tidak ada yang disalin.")).toBeInTheDocument();
    expect(scheduleStore.get().draft).toBeNull();
  });

  it("keeps the draft and hides Simpan jadwal when the impact request fails, with retry", async () => {
    setup({ failDraft: true });
    saveSchedule([SLOT]);
    renderDapur();
    await userEvent.click(await screen.findByRole("button", { name: "Tambah porsi keluarga" }));
    const bar = await screen.findByTestId("draft-bar");
    expect(await within(bar).findByRole("button", { name: "Coba lagi" })).toBeInTheDocument();
    expect(within(bar).queryByRole("button", { name: "Simpan jadwal" })).toBeNull();
    expect(scheduleStore.get().draft?.[0]?.portions).toBe(3);
  });

  it("names the dishes with missing prices and still allows saving", async () => {
    setup({ missing: ["ayam_goreng_bumbu_kuning"] });
    saveSchedule([SLOT]);
    renderDapur();
    await userEvent.click(await screen.findByRole("link", { name: "Pilih dari Buku Resep, Pagi" }));
    await userEvent.click(await screen.findByTestId("resep-card-ayam_goreng_bumbu_kuning"));
    const bar = await screen.findByTestId("draft-bar");
    expect(await within(bar).findByTestId("draft-missing")).toHaveTextContent(
      "Estimasi belum lengkap. Harga belum ada untuk: Ayam Goreng Bumbu Kuning",
    );
    expect(bar).not.toHaveTextContent("Rp 0");
    await userEvent.click(within(bar).getByRole("button", { name: "Simpan jadwal" }));
    expect(scheduleStore.get().saved).toHaveLength(2);
  });

  it("keeps the draft across a reload of the store", async () => {
    setup();
    saveSchedule([SLOT]);
    renderDapur();
    await userEvent.click(await screen.findByRole("button", { name: "Tambah porsi keluarga" }));
    scheduleStore.reload();
    expect(scheduleStore.get().draft?.[0]?.portions).toBe(3);
  });
});
