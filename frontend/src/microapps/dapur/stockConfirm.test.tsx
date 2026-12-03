/**
 * superapp-v1 task 3.2: "Sudah punya" toggle, aggregation after "Simpan jadwal" and the
 * Stock_Confirmation dialog (Requirements 11.4, 12.1-12.7).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AppRoutes } from "../../App";
import { ClockContext } from "../../app/clock";
import { configureApi } from "../../lib/api";
import { demoHouseholdResponse } from "../../lib/schemas";
import { DEMO_KEYS, demoExtrasFromHousehold, enterDemo, exitDemo } from "../../state/demoSlot";
import { demoOwnedStore, ownedKey, ownedStore, OWNED_KEY } from "../../state/owned";
import { profileStore } from "../../state/profile";
import { demoScheduleStore, EMPTY_SCHEDULE, type ScheduleSlot, scheduleStore } from "../../state/schedule";
import { bundleJson, demoProfile, liveFetch, offlineFetch } from "../../test/bundle";
import { DishIngredients } from "./DishIngredients";
import { needsQueryKey } from "./needsQuery";
import { useNeedsAggregation } from "./NeedsAggregation";
import { buildNeedsRequest, ownedCommodityIds } from "./stockConfirm";

const META = { currency: "IDR", province: "nasional", period: "2026-11", price_snapshot_id: "snap-1" };
const SLOT: ScheduleSlot = { date: "2026-11-23", meal: "siang", recipeId: "telur_balado", portions: 2 };

type ReqSlot = { date: string; meal: string; recipe_id: string; portions: number };

const line = (id: string, qty: number) => ({
  commodity_id: id,
  unit: "g",
  total_qty_base: qty,
  qty_family_base: qty,
  price_per_ref_unit: 30000,
  cost: qty * 10,
  source_tag: "official",
  is_stale: false,
  badge: "official",
});

/** Fake Engine answer of /schedule/needs; `owned` moves lines to `subtracted`. */
function fakeNeeds(owned: string[] | undefined) {
  const all = [line("telur_ayam_ras", 600), line("cabai_merah", 150)];
  const kept = all.filter((l) => !(owned ?? []).includes(l.commodity_id));
  const list = { lines: kept, total: kept.length * 1000, complete: true, missing_commodity_ids: [] };
  return {
    ...META,
    weeks: [{ week_start: "2026-11-23", ...list }],
    shopping_list: list,
    total: list.total,
    complete: true,
    missing_commodity_ids: [],
    subtracted: all.filter((l) => (owned ?? []).includes(l.commodity_id)),
  };
}

interface NeedsCall {
  slots: ReqSlot[];
  owned?: string[];
  raw: Record<string, unknown>;
}

function setup(opts: { failNeeds?: () => boolean } = {}) {
  const needsCalls: NeedsCall[] = [];
  const bundle = liveFetch();
  configureApi({
    offlineOnly: false,
    fetch: async (url, init) => {
      if (url.endsWith("/schedule/cost")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as { slots: ReqSlot[]; compare_to?: ReqSlot[] };
        const cost = (s: ReqSlot[]) =>
          s.map((x) => ({ ...x, cost: 10000 * x.portions, complete: true, missing_commodity_ids: [] }));
        const main = cost(body.slots);
        const total = main.reduce((n, s) => n + s.cost, 0);
        const extra: Record<string, unknown> = {};
        if (body.compare_to) {
          const cmp = cost(body.compare_to).reduce((n, s) => n + s.cost, 0);
          extra.compare_to_total = cmp;
          extra.compare_to_complete = true;
          extra.delta = total - cmp;
        }
        return new Response(
          JSON.stringify({ ...META, slots: main, total, complete: true, missing_commodity_ids: [], ...extra }),
          { status: 200 },
        );
      }
      if (url.endsWith("/schedule/needs")) {
        const raw = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        needsCalls.push({ slots: raw.slots as ReqSlot[], owned: raw.owned as string[] | undefined, raw });
        if (opts.failNeeds?.()) return new Response("{}", { status: 500 });
        return new Response(JSON.stringify(fakeNeeds(raw.owned as string[] | undefined)), { status: 200 });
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
  return needsCalls;
}

function renderDapur(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  const view = render(
    <QueryClientProvider client={client}>
      <ClockContext.Provider value={() => new Date(2026, 10, 23, 9, 0, 0)}>
        <MemoryRouter initialEntries={["/app/dapur?tab=jadwal"]}>
          <AppRoutes />
        </MemoryRouter>
      </ClockContext.Provider>
    </QueryClientProvider>,
  );
  return { ...view, client };
}

/** Edit the draft (one more portion) and press "Simpan jadwal". */
async function saveEdit() {
  await userEvent.click(await screen.findByRole("button", { name: "Tambah porsi keluarga" }));
  const bar = await screen.findByTestId("draft-bar");
  await userEvent.click(await within(bar).findByRole("button", { name: "Simpan jadwal" }));
}

beforeEach(() => {
  scheduleStore.set({ saved: [SLOT], draft: null, savedAt: null });
});

afterEach(() => {
  exitDemo();
  scheduleStore.set(EMPTY_SCHEDULE);
  ownedStore.set([]);
  profileStore.set(null);
});

describe("buildNeedsRequest", () => {
  const marks = [ownedKey("telur_balado", "telur_ayam_ras"), ownedKey("other_dish", "bawang")];

  it("has no owned field without confirmation, whatever the marks are", () => {
    const req = buildNeedsRequest([SLOT], marks, false);
    expect("owned" in req).toBe(false);
    expect(req.slots).toEqual([SLOT]);
  });

  it("adds only the marked commodities of recipes in the schedule once confirmed", () => {
    expect(buildNeedsRequest([SLOT], marks, true).owned).toEqual(["telur_ayam_ras"]);
    expect(ownedCommodityIds([SLOT], marks)).toEqual(["telur_ayam_ras"]);
  });

  it("has no owned field when confirmed but nothing is marked", () => {
    expect("owned" in buildNeedsRequest([SLOT], [], true)).toBe(false);
  });
});

describe("Sudah punya toggle", () => {
  function renderDetail() {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/app/hidangan/telur_balado?portions=1"]}>
          <DishIngredients
            profile={demoProfile()}
            recipeId="telur_balado"
            dishName="Telur Balado"
            commodityName={(id) => `nama:${id}`}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it("shows one labelled toggle per ingredient with a 44 px target, and persists it per recipe and commodity", async () => {
    renderDetail();
    const list = await screen.findByTestId("ingredient-lines");
    const rows = within(list).getAllByRole("listitem");
    const first = rows[0]!;
    expect(within(first).getByText("Ada")).toBeInTheDocument();
    const label = first.querySelector("label")!;
    expect(label.className).toContain("min-h-11");
    expect(label.className).toContain("min-w-11");
    const box = within(first).getByRole("checkbox");
    expect(box).not.toBeChecked();
    await userEvent.click(box);
    expect(box).toBeChecked();
    const marks = ownedStore.get();
    expect(marks).toHaveLength(1);
    expect(marks[0]!.startsWith("telur_balado|")).toBe(true);
    expect(localStorage.getItem(OWNED_KEY)).toContain("telur_balado|");
    ownedStore.reload();
    expect(ownedStore.get()).toEqual(marks);
    await userEvent.click(box);
    expect(ownedStore.get()).toEqual([]);
  });

  it("keeps demo and personal marks apart and removes demo marks with the demo cleanup", async () => {
    ownedStore.set([ownedKey("sayur_asam", "asam")]);
    const personal = localStorage.getItem(OWNED_KEY);
    expect(enterDemo(demoProfile()).ok).toBe(true);
    renderDetail();
    const list = await screen.findByTestId("ingredient-lines");
    const box = within(within(list).getAllByRole("listitem")[0]!).getByRole("checkbox");
    expect(box).not.toBeChecked();
    await userEvent.click(box);
    expect(demoOwnedStore.get()).toHaveLength(1);
    expect(localStorage.getItem(DEMO_KEYS.owned)).not.toBeNull();
    expect(localStorage.getItem(OWNED_KEY)).toBe(personal);
    exitDemo();
    expect(localStorage.getItem(DEMO_KEYS.owned)).toBeNull();
    expect(demoOwnedStore.get()).toEqual([]);
    expect(localStorage.getItem(OWNED_KEY)).toBe(personal);
  });
});

describe("aggregation after Simpan jadwal", () => {
  it("with no marks: no dialog, one request without owned, list stored under the shared key", async () => {
    const calls = setup();
    const { client } = renderDapur();
    await saveEdit();
    await screen.findByText("Daftar kebutuhan diperbarui dari jadwal tersimpan.");
    // UX fix 5: the success status links on to the needs list.
    expect(screen.getByRole("link", { name: "Lihat daftar kebutuhan" })).toHaveAttribute("href", "/app/daftar");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls).toHaveLength(1);
    expect("owned" in calls[0]!.raw).toBe(false);
    expect(calls[0]!.slots).toEqual([{ date: "2026-11-23", meal: "siang", recipe_id: "telur_balado", portions: 3 }]);
    const saved = scheduleStore.get();
    const cached = client.getQueryData(needsQueryKey("personal", saved.savedAt, demoProfile(), saved.saved));
    expect(cached).toBeDefined();
  });

  it("with marks: shows the dialog with Engine quantities and sends no owned before confirming", async () => {
    ownedStore.set([ownedKey("telur_balado", "telur_ayam_ras")]);
    const calls = setup();
    renderDapur();
    await saveEdit();
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByTestId("stock-lines")).toHaveTextContent("600 g");
    expect(within(dialog).getByRole("button", { name: "Kurangi dari daftar" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Jangan kurangi" })).toBeInTheDocument();
    expect(calls).toHaveLength(1);
    expect("owned" in calls[0]!.raw).toBe(false);
    expect(dialog).toHaveFocus();
  });

  it("confirm sends owned and stores the subtracted list", async () => {
    ownedStore.set([ownedKey("telur_balado", "telur_ayam_ras")]);
    const calls = setup();
    const { client } = renderDapur();
    await saveEdit();
    await userEvent.click(await screen.findByRole("button", { name: "Kurangi dari daftar" }));
    await screen.findByText("Daftar kebutuhan diperbarui dari jadwal tersimpan.");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls).toHaveLength(2);
    expect(calls[1]!.owned).toEqual(["telur_ayam_ras"]);
    const saved = scheduleStore.get();
    const cached = client.getQueryData(needsQueryKey("personal", saved.savedAt, demoProfile(), saved.saved)) as {
      data: { subtracted: unknown[]; shopping_list: { lines: unknown[] } };
    };
    expect(cached.data.subtracted).toHaveLength(1);
    expect(cached.data.shopping_list.lines).toHaveLength(1);
    expect(ownedStore.get()).toEqual([ownedKey("telur_balado", "telur_ayam_ras")]);
  });

  it("decline sends no owned, keeps the list and keeps the marks", async () => {
    const marks = [ownedKey("telur_balado", "telur_ayam_ras")];
    ownedStore.set(marks);
    const calls = setup();
    const { client } = renderDapur();
    await saveEdit();
    await userEvent.click(await screen.findByRole("button", { name: "Jangan kurangi" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls).toHaveLength(1);
    expect(calls.some((c) => "owned" in c.raw)).toBe(false);
    expect(ownedStore.get()).toEqual(marks);
    const saved = scheduleStore.get();
    const cached = client.getQueryData(needsQueryKey("personal", saved.savedAt, demoProfile(), saved.saved)) as {
      data: { subtracted: unknown[]; shopping_list: { lines: unknown[] } };
    };
    expect(cached.data.subtracted).toHaveLength(0);
    expect(cached.data.shopping_list.lines).toHaveLength(2);
  });

  it("Escape declines like the decline button", async () => {
    ownedStore.set([ownedKey("telur_balado", "telur_ayam_ras")]);
    const calls = setup();
    renderDapur();
    await saveEdit();
    await screen.findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls).toHaveLength(1);
    expect(ownedStore.get()).toHaveLength(1);
  });

  it("an Engine failure keeps the previous list and offers retry", async () => {
    let fail = true;
    const calls = setup({ failNeeds: () => fail });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const previousKey = needsQueryKey("personal", null, demoProfile(), [SLOT]);
    const previous = { data: fakeNeeds(undefined) };
    client.setQueryData(previousKey, previous);
    renderDapur(client);
    await saveEdit();
    const status = await screen.findByTestId("needs-status");
    expect(status).toHaveTextContent("Daftar sebelumnya tetap dipakai");
    expect(client.getQueryData(previousKey)).toBe(previous);
    expect(client.getQueriesData({ queryKey: ["needs"] })).toHaveLength(1);
    fail = false;
    await userEvent.click(within(status).getByRole("button", { name: "Coba lagi" }));
    await screen.findByText("Daftar kebutuhan diperbarui dari jadwal tersimpan.");
    expect(calls).toHaveLength(2);
    expect(client.getQueriesData({ queryKey: ["needs"] })).toHaveLength(2);
  });

  it("a failed confirmed request keeps the unconfirmed list", async () => {
    ownedStore.set([ownedKey("telur_balado", "telur_ayam_ras")]);
    let n = 0;
    setup({ failNeeds: () => ++n > 1 });
    const { client } = renderDapur();
    await saveEdit();
    await userEvent.click(await screen.findByRole("button", { name: "Kurangi dari daftar" }));
    const status = await screen.findByTestId("needs-status");
    expect(within(status).getByRole("button", { name: "Coba lagi" })).toBeInTheDocument();
    const saved = scheduleStore.get();
    const cached = client.getQueryData(needsQueryKey("personal", saved.savedAt, demoProfile(), saved.saved)) as {
      data: { subtracted: unknown[] };
    };
    expect(cached.data.subtracted).toHaveLength(0);
  });

  it("draft edits do not change the needs request", async () => {
    const calls = setup();
    renderDapur();
    await saveEdit();
    await screen.findByText("Daftar kebutuhan diperbarui dari jadwal tersimpan.");
    expect(calls).toHaveLength(1);
    await userEvent.click(await screen.findByRole("button", { name: "Tambah porsi keluarga" }));
    await screen.findByTestId("draft-bar");
    expect(scheduleStore.get().draft?.[0]?.portions).toBe(4);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.slots[0]!.portions).toBe(3);
  });
});

describe("demo mode", () => {
  function Harness({ profile }: { profile: ReturnType<typeof demoProfile> }) {
    const { run, panel } = useNeedsAggregation(profile);
    return (
      <div>
        <button type="button" onClick={run}>
          aggregate
        </button>
        {panel}
      </div>
    );
  }

  it("shows the offline message and keeps the previous list when the bundle lacks the request", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    const profile = demoProfile();
    expect(enterDemo(profile).ok).toBe(true);
    const changed: ScheduleSlot[] = [{ date: "2026-12-01", meal: "pagi", recipeId: "telur_balado", portions: 7 }];
    demoScheduleStore.set({ saved: changed, draft: null, savedAt: "2026-11-23T02:00:00.000Z" });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const previousKey = needsQueryKey("demo", null, profile, [SLOT]);
    const previous = { data: bundleJson("GET /api/v1/demo/household") };
    client.setQueryData(previousKey, previous);
    render(
      <QueryClientProvider client={client}>
        <Harness profile={profile} />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "aggregate" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Perlu koneksi untuk data ini."));
    expect(client.getQueryData(previousKey)).toBe(previous);
    expect(client.getQueriesData({ queryKey: ["needs"] })).toHaveLength(1);
  });

  it("confirming a stock subtraction in demo shows the demo note, no numbers and no OfflineMiss (batch 1 item 4)", async () => {
    const requests: string[] = [];
    const bundled = offlineFetch();
    configureApi({
      offlineOnly: true,
      fetch: async (url, init) => {
        requests.push(String(init?.body ?? ""));
        return bundled(url);
      },
    });
    const profile = demoProfile();
    const household = demoHouseholdResponse.parse(bundleJson("GET /api/v1/demo/household")).household;
    expect(enterDemo(profile, demoExtrasFromHousehold(household)).ok).toBe(true);
    demoOwnedStore.set([ownedKey("telur_balado", "telur_ayam_ras")]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <Harness profile={profile} />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "aggregate" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Kurangi dari daftar" }));
    const note = await screen.findByTestId("needs-demo-stock");
    await waitFor(() =>
      expect(note).toHaveTextContent("Dalam mode demo, pengurangan stok hanya contoh untuk Telur Ayam Ras."),
    );
    expect(note.textContent).not.toMatch(/Rp|\d+\s?g\b/);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(requests.some((b) => b.includes('"owned"'))).toBe(false);
  });
});
