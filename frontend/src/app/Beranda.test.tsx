/** money-first task 4 (R2): Beranda leads with money; check-up rows show Engine facts or say they are unavailable. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { configureApi } from "../lib/api";
import { profileStore } from "../state/profile";
import { wishlistStore } from "../state/wishlist";
import { bundleJson, demoProfile, findEntry, jsonResponse, liveFetch } from "../test/bundle";
import { Beranda } from "./Beranda";
import { ClockContext } from "./clock";
import { greeting } from "./greeting";

function renderAt(hour: number) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ClockContext.Provider value={() => new Date(2026, 10, 27, hour, 0, 0)}>
        <MemoryRouter>
          <Beranda />
        </MemoryRouter>
      </ClockContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  profileStore.set(null);
  wishlistStore.set([]);
});
afterEach(() => {
  vi.restoreAllMocks();
  profileStore.set(null);
  wishlistStore.set([]);
});

describe("greeting", () => {
  it("matches the band edges", () => {
    expect([3, 4, 10, 11, 14, 15, 17, 18, 0].map(greeting)).toEqual([
      "malam", "pagi", "pagi", "siang", "siang", "sore", "sore", "malam", "malam",
    ]);
  });
});

describe("Beranda without household data", () => {
  it("shows greeting, tagline and the grid, with no number anywhere in the money sections", () => {
    renderAt(8);
    expect(screen.getByRole("heading", { name: "Selamat pagi" })).toBeInTheDocument();
    expect(screen.getByText("Cukup-in uang keluarga bulan ini.")).toBeInTheDocument();
    // The app shell header and Bottom_Nav carry Profil; Beranda has no second header (batch 1 item 6a).
    expect(screen.queryByRole("link", { name: "Profil" })).toBeNull();
    expect(within(screen.getByTestId("modules-available")).getAllByRole("listitem")).toHaveLength(5);
    expect(within(screen.getByTestId("modules-soon")).getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByText("Contoh fiktif")).toBeNull();

    // R2.3: every unavailable fact says so and shows no placeholder number.
    expect(screen.getByTestId("money-hero-figure")).toHaveTextContent("Tidak tersedia");
    expect(screen.getByTestId("cek-fact-envelope")).toHaveTextContent("Tidak tersedia");
    expect(screen.getByTestId("cek-fact-envelope").textContent).not.toMatch(/\d/);
    expect(screen.getByTestId("cek-fact-jadwal")).toHaveTextContent("Belum ada jadwal tersimpan");
    expect(screen.getByTestId("cek-fact-tunda")).toHaveTextContent("Belum ada barang yang ditunda");
    expect(screen.getByTestId("cek-fact-jadwal").textContent).not.toMatch(/\d/);
  });

  it("orders the sections: hero, check-up, Hemat dari dapur, grid, Jual teaser (R2.1)", () => {
    renderAt(8);
    const order = [
      screen.getByRole("heading", { level: 1 }),
      screen.getByTestId("money-hero"),
      screen.getByTestId("cek-kesehatan"),
      screen.getByTestId("hemat-dapur"),
      screen.getByTestId("modules-available"),
      screen.getByRole("region", { name: "Jual atau berikan barang" }),
    ];
    for (let i = 1; i < order.length; i++) {
      const before = order[i - 1] as HTMLElement;
      const after = order[i] as HTMLElement;
      expect(before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING, `section ${i}`).toBeTruthy();
    }
    expect(screen.getByRole("heading", { name: "Sisa uang bulan ini" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Cek kesehatan uang" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Hemat dari dapur" })).toBeInTheDocument();
  });

  it("has one action per available row and marks Tagihan as 'Segera' without an action (R2.2, R2.4)", () => {
    renderAt(8);
    const row = (id: string) => within(screen.getByTestId(`cek-row-${id}`));
    expect(row("envelope").getByRole("link")).toHaveAttribute("href", "/app/dapur?tab=harga");
    expect(row("jadwal").getByRole("link", { name: "Buka Dapur" })).toHaveAttribute("href", "/app/dapur");
    expect(row("tunda").getByRole("link", { name: "Lihat Tunda" })).toHaveAttribute("href", "/app/tunda");
    expect(row("tagihan").queryByRole("link")).toBeNull();
    expect(screen.getByTestId("cek-fact-tagihan")).toHaveTextContent("Segera");
    expect(screen.getByTestId("cek-row-tagihan")).toHaveAttribute("data-tone", "soon");
    expect(screen.getByRole("link", { name: "Lihat Uang" })).toHaveAttribute("href", "/app/dompet");
  });
});

/** Bundle answers with the two money responses replaced by fictional fixtures. */
function fixtureFetch(opts: { impact?: { remaining: number; over_by: number } | "fail"; room?: { remaining: number; over_by: number } | "fail" }) {
  const [roomKey] = findEntry("POST /api/v1/dompet/breathing-room ");
  const roomRaw = bundleJson(roomKey) as { currency: string; breathing_room: Record<string, unknown> };
  return liveFetch((key) => {
    if (key.startsWith("POST /api/v1/dompet/breathing-room ") && opts.room) {
      if (opts.room === "fail") return new Response("{}", { status: 500 });
      return jsonResponse(
        JSON.stringify({ ...roomRaw, metric: "household_balance", breathing_room: { ...roomRaw.breathing_room, ...opts.room } }),
      );
    }
    if (key.startsWith("POST /api/v1/budget/impact ") && opts.impact) {
      if (opts.impact === "fail") return new Response("{}", { status: 500 });
      return jsonResponse(
        JSON.stringify({
          currency: "IDR",
          metric: "cooking_budget_balance",
          impact: { plan_total: 1_000_000, food_envelope: 1_000_000, ...opts.impact },
        }),
      );
    }
    return undefined;
  });
}

describe("Beranda with household data", () => {
  it("shows the Engine remaining in the hero, with the proportion bar and 'Lihat Uang'", async () => {
    configureApi({ fetch: fixtureFetch({ room: { remaining: 5_000_000, over_by: 0 } }), offlineOnly: false });
    profileStore.set(demoProfile());
    renderAt(8);
    expect(await screen.findByTestId("money-hero-bar", {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByTestId("money-hero-figure")).toHaveTextContent("Rp 5.000.000");
    expect(screen.getByRole("link", { name: "Lihat Uang" })).toHaveAttribute("href", "/app/dompet");
  });

  it("colors the envelope row by the Engine fact: short is peach, enough is sage", async () => {
    configureApi({ fetch: fixtureFetch({ impact: { remaining: 0, over_by: 91_358 } }), offlineOnly: false });
    profileStore.set(demoProfile());
    const first = renderAt(8);
    await vi.waitFor(() => expect(screen.getByTestId("cek-fact-envelope")).toHaveTextContent("Kurang Rp 91.358"), { timeout: 5000 });
    expect(screen.getByTestId("cek-row-envelope")).toHaveAttribute("data-tone", "short");
    expect(within(screen.getByTestId("cek-row-envelope")).getByRole("link")).toHaveAttribute("href", "/app/dapur?tab=harga");
    first.unmount();

    configureApi({ fetch: fixtureFetch({ impact: { remaining: 111_111, over_by: 0 } }), offlineOnly: false });
    renderAt(8);
    await vi.waitFor(() => expect(screen.getByTestId("cek-fact-envelope")).toHaveTextContent("Sisa Rp 111.111"), { timeout: 5000 });
    expect(screen.getByTestId("cek-row-envelope")).toHaveAttribute("data-tone", "enough");
  });

  it("says 'Tidak tersedia' with no number when the Engine request fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    configureApi({ fetch: fixtureFetch({ impact: "fail", room: "fail" }), offlineOnly: false });
    profileStore.set(demoProfile());
    renderAt(8);
    const fact = screen.getByTestId("cek-fact-envelope");
    await vi.waitFor(() => expect(fact).toHaveTextContent("Tidak tersedia"), { timeout: 5000 });
    expect(fact.textContent).not.toMatch(/\d/);
    expect(screen.getByTestId("cek-row-envelope")).toHaveAttribute("data-tone", "unknown");
    await vi.waitFor(() => expect(screen.getByTestId("money-hero-figure")).toHaveTextContent("Tidak tersedia"), { timeout: 5000 });
  });

  it("counts waiting Tunda items (a count, not money) and keeps the 'not savings' note", () => {
    wishlistStore.set([
      { id: "w1", name: "Sepatu", price: 500_000, createdAt: "2026-10-31T00:00:00.000Z", status: "cooling" },
      { id: "w2", name: "Tas", price: 300_000, createdAt: "2026-10-31T00:00:00.000Z", status: "dropped" },
    ]);
    renderAt(8);
    expect(screen.getByTestId("cek-fact-tunda")).toHaveTextContent("1 barang menunggu, tidak dihitung sebagai tabungan");
    expect(screen.getByTestId("cek-fact-tunda").textContent).not.toMatch(/Rp/);
  });
});
