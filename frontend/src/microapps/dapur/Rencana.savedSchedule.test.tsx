/**
 * superapp-v1 task 4.2 part B: the "Jadwal tersimpan" summary on Rencana (Requirements 3.1, 19.3).
 * The swap flow and the envelope bar stay as they were.
 */

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { configureApi, postScheduleCost } from "../../lib/api";
import { formatRupiah } from "../../lib/format";
import { demoHouseholdResponse } from "../../lib/schemas";
import { demoExtrasFromHousehold, enterDemo, exitDemo } from "../../state/demoSlot";
import { profileStore } from "../../state/profile";
import { EMPTY_SCHEDULE, type ScheduleSlot, scheduleStore } from "../../state/schedule";
import { swapsStore } from "../../state/swaps";
import { bundleJson, demoProfile, liveFetch, offlineFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";

const META = { currency: "IDR", province: "nasional", period: "2026-11", price_snapshot_id: "snap-1" };
const SAVED_AT = "2026-11-23T02:00:00.000Z";
const SLOTS: ScheduleSlot[] = [
  { date: "2026-11-23", meal: "siang", recipeId: "telur_balado", portions: 2 },
  { date: "2026-11-24", meal: "malam", recipeId: "telur_balado", portions: 3 },
];

const costBody = (complete: boolean) => ({
  ...META,
  slots: SLOTS.map((s) => ({
    date: s.date,
    meal: s.meal,
    recipe_id: s.recipeId,
    portions: s.portions,
    cost: complete ? 41664 : 0,
    complete,
    missing_commodity_ids: complete ? [] : ["telur"],
    lines: [],
  })),
  total: complete ? 83328 : 0,
  complete,
  missing_commodity_ids: complete ? [] : ["telur"],
});

/** Bundle for everything except `/schedule/cost`, which is a fixture response. */
function setup(complete = true) {
  const urls: string[] = [];
  const bundle = liveFetch();
  configureApi({
    offlineOnly: false,
    fetch: async (url, init) => {
      urls.push(url);
      if (url.endsWith("/schedule/cost")) return new Response(JSON.stringify(costBody(complete)), { status: 200 });
      return bundle(url, init);
    },
  });
  profileStore.set(demoProfile());
  swapsStore.set({ accepted: [], skipped: [] });
  return urls;
}

afterEach(() => {
  exitDemo();
  scheduleStore.set(EMPTY_SCHEDULE);
  swapsStore.set({ accepted: [], skipped: [] });
  profileStore.set(null);
});

describe("Rencana: Jadwal tersimpan", () => {
  it("shows the Engine estimate, the cooking events and the portions, with a link to Dapur", async () => {
    scheduleStore.set({ saved: SLOTS, draft: null, savedAt: SAVED_AT });
    setup();
    renderApp("/app/rencana");
    const card = await screen.findByTestId("saved-schedule-card");
    expect(within(card).getByRole("heading", { name: "Jadwal tersimpan di Dapur" })).toBeInTheDocument();
    expect(await within(card).findByTestId("saved-schedule-total")).toHaveTextContent("83.328");
    expect(within(card).getByTestId("saved-schedule-note")).toHaveTextContent("2 kali masak, total 5× porsi keluarga");
    expect(within(card).getByRole("link", { name: "Buka Dapur" })).toHaveAttribute("href", "/app/dapur?tab=jadwal");
    expect(within(card).queryByTestId("saved-schedule-incomplete")).toBeNull();
  });

  it("shows an empty state that links to Dapur and sends no cost request", async () => {
    const urls = setup();
    renderApp("/app/rencana");
    const empty = await screen.findByTestId("saved-schedule-empty");
    expect(within(empty).getByRole("link", { name: "Buka Dapur" })).toHaveAttribute("href", "/app/dapur?tab=jadwal");
    await screen.findByTestId("rencana-total");
    expect(urls.some((u) => u.endsWith("/schedule/cost"))).toBe(false);
  });

  it("shows Estimasi belum lengkap and never zero for an incomplete estimate", async () => {
    scheduleStore.set({ saved: SLOTS, draft: null, savedAt: SAVED_AT });
    setup(false);
    renderApp("/app/rencana");
    const card = await screen.findByTestId("saved-schedule-card");
    expect(await within(card).findByTestId("saved-schedule-incomplete")).toHaveTextContent("Estimasi belum lengkap");
    expect(card.querySelector("[data-money]")).toBeNull();
  });

  it("keeps the swap flow, decision card and envelope bar working next to the card", async () => {
    scheduleStore.set({ saved: SLOTS, draft: null, savedAt: SAVED_AT });
    setup();
    renderApp("/app/rencana");
    await screen.findByTestId("saved-schedule-total");
    expect(screen.getByTestId("envelope-marker")).toBeInTheDocument();
    expect(screen.getByTestId("preview-label")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Terima perubahan" }));
    expect(screen.getByRole("button", { name: "Batalkan" })).toBeInTheDocument();
    expect(screen.getByTestId("saved-schedule-card")).toBeInTheDocument();
  });

  it("makes the monthly favourites plan the subject: labelled estimate, explainer, saved card below (UX fix 1)", async () => {
    scheduleStore.set({ saved: SLOTS, draft: null, savedAt: SAVED_AT });
    setup();
    renderApp("/app/rencana");
    const total = await screen.findByTestId("rencana-total");
    const tile = total.parentElement as HTMLElement;
    expect(tile).toHaveTextContent("Perkiraan sebulan (menu favorit)");
    expect(tile).not.toHaveTextContent("Total rencana");
    expect(within(tile).getByTestId("rencana-monthly-note")).toHaveTextContent(
      "Dihitung dari pola menu favoritmu selama sebulan, terpisah dari jadwal yang kamu simpan di Dapur.",
    );
    const card = await screen.findByTestId("saved-schedule-card");
    expect(total.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText(/Anggaran masak masih terlampaui/)).toBeNull();
  });

  it("offers Kembali ke Dapur after Terima perubahan (UX fix 5)", async () => {
    setup();
    renderApp("/app/rencana");
    await screen.findByTestId("rencana-total");
    expect(screen.queryByTestId("back-to-dapur")).toBeNull();
    await userEvent.click(await screen.findByRole("button", { name: "Terima perubahan" }));
    expect(await screen.findByRole("link", { name: "Kembali ke Dapur" })).toHaveAttribute("href", "/app/dapur?tab=jadwal");
  });

  it("touch target of the link is at least 44 px (min-h-11 min-w-11)", async () => {
    setup();
    renderApp("/app/rencana");
    const link = within(await screen.findByTestId("saved-schedule-empty")).getByRole("link");
    expect(link.className).toContain("min-h-11");
    expect(link.className).toContain("min-w-11");
  });
});

describe("Rencana: Jadwal tersimpan in demo mode", () => {
  const household = demoHouseholdResponse.parse(bundleJson("GET /api/v1/demo/household")).household;
  const extras = demoExtrasFromHousehold(household);

  it("answers the demo schedule from the bundle with the bundled request", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    const expected = await postScheduleCost(demoProfile(), extras.schedule ?? []);
    const total = formatRupiah(expected.data.total);

    configureApi({ fetch: liveFetch(), offlineOnly: false });
    expect(enterDemo(demoProfile(), extras).ok).toBe(true);
    renderApp("/app/rencana");
    const card = await screen.findByTestId("saved-schedule-card");
    expect(await within(card).findByTestId("saved-schedule-total")).toHaveTextContent(total);
    expect(within(card).getByTestId("saved-schedule-note")).toHaveTextContent("14 kali masak");
    expect(within(card).queryByRole("alert")).toBeNull();
  });

  it("shows the offline message for a schedule the bundle does not contain", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    expect(enterDemo(demoProfile()).ok).toBe(true);
    const { demoScheduleStore } = await import("../../state/schedule");
    demoScheduleStore.set({
      saved: [{ date: "2026-12-01", meal: "pagi", recipeId: "telur_balado", portions: 7 }],
      draft: null,
      savedAt: SAVED_AT,
    });
    renderApp("/app/rencana");
    const card = await screen.findByTestId("saved-schedule-card");
    expect(await within(card).findByRole("alert")).toHaveTextContent("Perlu koneksi untuk data ini.");
    expect(within(card).queryByTestId("saved-schedule-total")).toBeNull();
  });
});
