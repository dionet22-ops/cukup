/**
 * superapp-v1 task 5.3, Requirements 14.5 to 14.10: Tunda detail view, flow and hours of work.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { dictionaries } from "../../i18n";
import { configureApi } from "../../lib/api";
import { languageStore } from "../../state/language";
import { profileStore, type Profile } from "../../state/profile";
import { type WishItem, countedSavings, wishlistStore } from "../../state/wishlist";
import { demoProfile, jsonResponse, liveFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";

const DAY = 86_400_000;
const LINK = "https://shop.example/panci?id=7";

function noIncomeProfile(): Profile {
  const p: Partial<Profile> = { ...demoProfile() };
  delete p.income;
  return p as Profile;
}

function setup(profile: Profile, fetchImpl: ReturnType<typeof liveFetch> = liveFetch(), offlineOnly = false) {
  languageStore.set("id");
  configureApi({ fetch: fetchImpl, offlineOnly });
  profileStore.set(profile);
}

const wish = (over: Partial<WishItem> = {}): WishItem => ({
  id: "w1",
  name: "Panci",
  price: 250000,
  createdAt: new Date().toISOString(),
  status: "cooling",
  ...over,
});

const openDetail = async (name = "Panci") =>
  userEvent.click(await screen.findByRole("button", { name: `Lihat detail ${name}` }));

describe("Tunda detail (14.5, 14.6)", () => {
  it("shows name, price, status, days left and the link as stored text with safe attributes", async () => {
    setup(noIncomeProfile());
    wishlistStore.set([wish({ productLink: LINK })]);
    renderApp("/app/tunda");
    await openDetail();
    const detail = await screen.findByTestId("tunda-detail");
    expect(within(detail).getByRole("heading", { name: "Panci" })).toHaveFocus();
    expect(detail).toHaveTextContent("250.000");
    expect(within(detail).getByTestId("tunda-detail-status")).toHaveTextContent("Masa tunggu");
    expect(within(detail).getByTestId("tunda-detail-days")).toHaveTextContent("7 hari lagi");
    const link = within(detail).getByTestId("tunda-detail-link");
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", LINK);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link.textContent).toBe(LINK);
    expect(detail).toHaveTextContent("membuka situs luar");
    expect(detail.textContent ?? "").not.toMatch(/verifi|terverifikasi|tepercaya|aman|trusted|verified/i);
    expect(detail.querySelector("img, iframe")).toBeNull();
  });

  it("shows no link element when the wish has no link", async () => {
    setup(noIncomeProfile());
    wishlistStore.set([wish()]);
    renderApp("/app/tunda");
    await openDetail();
    const detail = await screen.findByTestId("tunda-detail");
    expect(within(detail).queryByRole("link")).toBeNull();
    expect(within(detail).getByTestId("tunda-detail-nolink")).toHaveTextContent(dictionaries.id["tunda.detail.noLink"]!);
  });

  it("does not render an unsafe stored link as a link", async () => {
    setup(noIncomeProfile());
    wishlistStore.set([wish({ productLink: "javascript:alert(1)" })]);
    renderApp("/app/tunda");
    await openDetail();
    expect(within(await screen.findByTestId("tunda-detail")).queryByRole("link")).toBeNull();
  });

  it("back returns to the list and focus goes to the opener", async () => {
    setup(noIncomeProfile());
    wishlistStore.set([wish()]);
    renderApp("/app/tunda");
    await openDetail();
    await userEvent.click(await screen.findByRole("button", { name: dictionaries.id["tunda.detail.back"]! }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Lihat detail Panci" })).toHaveFocus());
  });
});

describe("Tunda flow (14.7, 14.8)", () => {
  const ready = () => wish({ createdAt: new Date(Date.now() - 8 * DAY).toISOString(), status: "cooling" });

  it("a wish older than 7 days is in evaluation with three actions", async () => {
    setup(noIncomeProfile());
    wishlistStore.set([ready()]);
    renderApp("/app/tunda");
    await openDetail();
    const detail = await screen.findByTestId("tunda-detail");
    expect(within(detail).getByTestId("tunda-detail-status")).toHaveAttribute("data-status", "evaluate");
    for (const label of ["Tetap rencanakan", "Tunda lagi", "Tidak jadi"]) {
      expect(within(detail).getByRole("button", { name: label })).toBeInTheDocument();
    }
  });

  it("a wish inside 7 days offers no evaluation actions", async () => {
    setup(noIncomeProfile());
    wishlistStore.set([wish()]);
    renderApp("/app/tunda");
    await openDetail();
    const detail = await screen.findByTestId("tunda-detail");
    expect(within(detail).queryByRole("button", { name: "Tetap rencanakan" })).toBeNull();
  });

  it("'Tetap rencanakan' sets planned", async () => {
    setup(noIncomeProfile());
    wishlistStore.set([ready()]);
    renderApp("/app/tunda");
    await openDetail();
    await userEvent.click(await screen.findByRole("button", { name: "Tetap rencanakan" }));
    expect(wishlistStore.get()[0]?.status).toBe("planned");
    expect(await screen.findByTestId("tunda-detail-status")).toHaveTextContent("Direncanakan");
  });

  it("'Tunda lagi' restarts the 7-day cooling-off and keeps the original save date", async () => {
    setup(noIncomeProfile());
    const original = ready();
    wishlistStore.set([original]);
    renderApp("/app/tunda");
    await openDetail();
    await userEvent.click(await screen.findByRole("button", { name: "Tunda lagi" }));
    const stored = wishlistStore.get()[0];
    expect(stored?.status).toBe("postponed");
    expect(stored?.createdAt).toBe(original.createdAt);
    expect(Date.now() - Date.parse(stored?.coolingStartedAt ?? "")).toBeLessThan(60_000);
    expect(await screen.findByTestId("tunda-detail-days")).toHaveTextContent("7 hari lagi");
    expect(screen.getByTestId("tunda-detail-dates")).toHaveTextContent(/^Disimpan .+ · tunggu sampai .+$/);
  });

  it("'Tidak jadi' keeps the item as dropped, shows a gentle note and leaves it out of savings", async () => {
    setup(noIncomeProfile());
    wishlistStore.set([ready(), wish({ id: "w2", name: "Sepatu", price: 100000 })]);
    renderApp("/app/tunda");
    await openDetail();
    await userEvent.click(await screen.findByRole("button", { name: "Tidak jadi" }));
    const stored = wishlistStore.get();
    expect(stored).toHaveLength(2);
    expect(stored[0]).toMatchObject({ id: "w1", name: "Panci", price: 250000, status: "dropped" });
    expect(countedSavings(stored).map((i) => i.id)).toEqual(["w2"]);
    const note = await screen.findByTestId("tunda-detail-note");
    expect(note).toHaveTextContent(dictionaries.id["tunda.note.dropped"]!);
    expect(note.textContent ?? "").not.toMatch(/boros|irit|hemat/i);
    await userEvent.click(screen.getByRole("button", { name: dictionaries.id["tunda.detail.back"]! }));
    const dropped = await screen.findByTestId("tunda-dropped");
    expect(dropped).toHaveTextContent("Panci");
  });
});

describe("Tunda hours of work (14.9)", () => {
  it("shows the engine hours in the detail when an income is set", async () => {
    const fetchImpl = liveFetch((key) =>
      key.startsWith("POST /api/v1/tunda/hours-of-work")
        ? jsonResponse(
            JSON.stringify({
              currency: "IDR",
              results: [
                {
                  id: "w1",
                  hours: { hours_rounded: 2, minutes: 130, monthly_income: 20000000, price: 250000, work_hours_per_month: 173 },
                },
              ],
            }),
          )
        : undefined,
    );
    setup(demoProfile(), fetchImpl);
    wishlistStore.set([wish()]);
    renderApp("/app/tunda");
    await openDetail();
    const detail = await screen.findByTestId("tunda-detail");
    await waitFor(() => expect(detail.querySelector('[data-money="hours"]')).not.toBeNull());
    expect(detail).toHaveTextContent("jam kerja");
    expect(fetchImpl.calls.some((k) => k.startsWith("POST /api/v1/tunda/hours-of-work"))).toBe(true);
  });

  it("shows 'belum tersedia' without an income and makes no hours request", async () => {
    const fetchImpl = liveFetch();
    setup(noIncomeProfile(), fetchImpl);
    wishlistStore.set([wish()]);
    renderApp("/app/tunda");
    await openDetail();
    const detail = await screen.findByTestId("tunda-detail");
    expect(within(detail).getByTestId("tunda-unavailable")).toHaveTextContent("belum tersedia");
    expect(fetchImpl.calls).toEqual([]);
  });

  it("demo mode: a request that is not in the bundle shows the offline message", async () => {
    setup(demoProfile(), liveFetch(), true);
    wishlistStore.set([wish({ id: "random-id" })]);
    renderApp("/app/tunda");
    expect(await screen.findByRole("alert")).toHaveTextContent(dictionaries.id["error.offline"]!);
  });

  it("shows an error state with retry when the hours request fails", async () => {
    const fetchImpl = liveFetch((key) =>
      key.startsWith("POST /api/v1/tunda/hours-of-work") ? jsonResponse(JSON.stringify({ detail: "x" }), 500) : undefined,
    );
    setup(demoProfile(), fetchImpl);
    wishlistStore.set([wish()]);
    renderApp("/app/tunda");
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("button", { name: dictionaries.id["error.retry"]! })).toBeInTheDocument();
  });
});

describe("Tunda states and offline form (14.10)", () => {
  it("shows the empty state with no items", async () => {
    setup(noIncomeProfile());
    wishlistStore.set([]);
    renderApp("/app/tunda");
    expect(await screen.findByText(dictionaries.id["tunda.empty"]!)).toBeInTheDocument();
  });

  it("adding a wish makes no network call", async () => {
    const spy = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    configureApi({ fetch: spy as unknown as typeof fetch, offlineOnly: false });
    languageStore.set("id");
    profileStore.set(noIncomeProfile());
    wishlistStore.set([]);
    renderApp("/app/tunda");
    await userEvent.type(await screen.findByLabelText("Nama barang"), "Panci");
    await userEvent.type(screen.getByLabelText("Harga (Rp)"), "250000");
    await userEvent.type(screen.getByLabelText(dictionaries.id["tunda.link"]!), LINK);
    await userEvent.click(screen.getByRole("button", { name: "Tambah" }));
    expect(wishlistStore.get()).toHaveLength(1);
    expect(spy).not.toHaveBeenCalled();
  }, 20000);
});
