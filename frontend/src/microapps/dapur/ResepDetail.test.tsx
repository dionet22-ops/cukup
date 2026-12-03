/**
 * spec buku-resep R4 (task 4.3): recipe detail layout, Bahan | Cara masak tabs, the Engine change
 * chip, and the honest missing-price state (also in the offline demo). Expected numbers come from
 * the bundle (real Engine output), never recomputed.
 */

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { configureApi, deltaBody, scheduleCostBody } from "../../lib/api";
import { keyFor } from "../../lib/canonical";
import { formatRupiah } from "../../lib/format";
import { rupiahFromApi } from "../../lib/money";
import { profileStore } from "../../state/profile";
import { bundleJson, demoProfile, liveFetch, offlineFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";

const rp = (n: number) => formatRupiah(rupiahFromApi(n));

const delta = bundleJson(
  keyFor("POST", "/api/v1/dishes/telur_balado/delta", deltaBody(demoProfile())),
) as { delta: { cost_now: number; delta_rupiah: number } };
const oneSlot = (portions: number) =>
  bundleJson(
    keyFor(
      "POST",
      "/api/v1/schedule/cost",
      scheduleCostBody(demoProfile(), [{ date: "2026-11-02", meal: "siang", recipeId: "telur_balado", portions }]),
    ),
  ) as { slots: { cost: number; lines: unknown[] }[] };

afterEach(() => profileStore.set(null));

function setup(offline = false) {
  configureApi(offline ? { fetch: offlineFetch(), offlineOnly: true } : { fetch: liveFetch(), offlineOnly: false });
  profileStore.set(demoProfile());
}

describe("recipe detail (R4)", () => {
  it("shows hero, back link, chips, Engine cost and the Engine change vs last month at 1x", async () => {
    setup();
    renderApp("/app/hidangan/telur_balado");
    expect(await screen.findByRole("heading", { level: 1, name: "Telur Balado" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kembali ke Buku Resep" })).toHaveAttribute("href", "/app/dapur?tab=resep");
    expect(await screen.findByText("4 langkah")).toBeInTheDocument();
    expect(screen.getByText("Pedas")).toBeInTheDocument();
    expect(screen.getByText("Telur")).toBeInTheDocument();
    const total = await screen.findByTestId("detail-total");
    expect(await within(total).findByText(rp(oneSlot(1).slots[0]!.cost))).toBeInTheDocument();
    expect(oneSlot(1).slots[0]!.cost).toBe(delta.delta.cost_now);
    const change = await screen.findByTestId("detail-change");
    expect(change).toHaveTextContent(formatRupiah(rupiahFromApi(delta.delta.delta_rupiah), "magnitude"));
    expect(change).toHaveTextContent("vs Oktober");
  });

  it("lists ingredient rows with an Ada mark, then the swap hint and the collapsible breakdown", async () => {
    setup();
    renderApp("/app/hidangan/telur_balado");
    const list = await screen.findByTestId("ingredient-lines");
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(oneSlot(1).slots[0]!.lines.length);
    expect(within(rows[0]!).getByRole("checkbox", { name: /^Ada: / })).toBeInTheDocument();
    expect(within(rows[0]!).getByText("Ada")).toBeInTheDocument();
    expect(await screen.findByTestId("detail-swap")).toHaveTextContent("Tukar pintar · usulan");
    expect(await screen.findByTestId("detail-more")).toBeInTheDocument();
    expect(screen.getByText("Rincian perubahan harga")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Harga di pasarku beda?" })).toBeInTheDocument();
  });

  it("drops the change chip when the portions are not 1 (the change is an Engine 1x figure)", async () => {
    setup();
    renderApp("/app/hidangan/telur_balado?portions=2");
    const total = await screen.findByTestId("detail-total");
    expect(await within(total).findByText(rp(oneSlot(2).slots[0]!.cost))).toBeInTheDocument();
    expect(screen.queryByTestId("detail-change")).toBeNull();
  });

  it("Cara masak tab shows the numbered steps and switches the sticky bar to Mulai masak", async () => {
    setup();
    renderApp("/app/hidangan/telur_balado");
    expect(screen.getByRole("link", { name: "Masak" })).toHaveAttribute("href", "/app/hidangan/telur_balado/masak");
    await userEvent.click(await screen.findByRole("tab", { name: "Cara masak" }));
    expect(screen.getByRole("tab", { name: "Cara masak" })).toHaveAttribute("aria-selected", "true");
    const steps = within(await screen.findByTestId("resep-steps")).getAllByRole("listitem");
    expect(steps).toHaveLength(4);
    expect(steps[0]).toHaveTextContent("Rebus telur");
    expect(steps[2]).toHaveTextContent("Tumis bumbu halus dengan minyak sampai harum dan matang. Aduk perlahan.");
    expect(screen.queryByTestId("ingredient-lines")).toBeNull();
    expect(screen.getByRole("link", { name: "Mulai masak" })).toHaveAttribute("href", "/app/hidangan/telur_balado/masak");
    expect(screen.getByRole("button", { name: "Tambah ke jadwal" })).toBeInTheDocument();
  });

  it("deep-links ?view=cara", async () => {
    setup();
    renderApp("/app/hidangan/sayur_lodeh?view=cara");
    expect(await screen.findByTestId("resep-steps")).toBeInTheDocument();
  });

  it.each([false, true])(
    "a dish the Engine refuses with missing_price shows Estimasi belum lengkap, not the offline message (offline=%s)",
    async (offline) => {
      setup(offline);
      renderApp("/app/hidangan/tumis_kangkung");
      const missing = await screen.findByTestId("detail-missing");
      expect(missing).toHaveTextContent("Harga kecap manis belum ada");
      expect(within(missing).getByRole("button", { name: "Isi harga kecap manis" })).toBeInTheDocument();
      const total = await screen.findByTestId("detail-total");
      expect(await within(total).findByText("Estimasi belum lengkap")).toBeInTheDocument();
      expect(total.textContent).not.toMatch(/Rp/);
      expect(screen.queryByTestId("detail-change")).toBeNull();
      expect(await screen.findByTestId("ingredient-lines")).toBeInTheDocument();
      expect(screen.queryByText("Perlu koneksi untuk data ini.")).toBeNull();
    },
  );
});
