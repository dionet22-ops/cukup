/**
 * polish-v2 task 4.7: Rencana reads the Active_Plan (Requirements 3.1, 3.9, 3.10, 3.12, 4.8).
 * Rendered through the real /app/rencana route with the demo-bundle fixtures; expected values come from the
 * bundle's engine output, never recomputed here.
 */

import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { configureApi } from "../../lib/api";
import { formatRupiah } from "../../lib/format";
import { rupiahFromApi } from "../../lib/money";
import { profileStore } from "../../state/profile";
import { swapsStore } from "../../state/swaps";
import { bundleJson, demoProfile, findEntry, liveFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";

const rp = (n: number) => formatRupiah(rupiahFromApi(n));
const [planKey] = findEntry("POST /api/v1/plan {");
const planJson = bundleJson(planKey) as { plan: { total: number; baseline_total: number; budget: number } };

function renderRencana() {
  configureApi({ fetch: liveFetch(), offlineOnly: false });
  profileStore.set(demoProfile());
  swapsStore.set({ accepted: [], skipped: [] });
  return renderApp("/app/rencana");
}

afterEach(() => vi.restoreAllMocks());

describe("Rencana on the Active_Plan", () => {
  it("labels the preview and shows the accept message with Batalkan", async () => {
    renderRencana();
    expect(await screen.findByTestId("preview-label")).toHaveTextContent("Usulan · belum diterapkan");
    expect(screen.getByTestId("rencana-total")).toHaveTextContent(rp(planJson.plan.baseline_total));

    await userEvent.click(screen.getByRole("button", { name: "Terima perubahan" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Perubahan diterapkan. Rencana dan daftar belanja diperbarui.",
    );
    expect(screen.getByRole("button", { name: "Batalkan" })).toBeInTheDocument();
    expect(screen.queryByTestId("preview-label")).not.toBeInTheDocument();
    expect(screen.getByTestId("rencana-total")).toHaveTextContent(rp(planJson.plan.total));
  });

  it("shows the excess or the balance from engine totals", async () => {
    renderRencana();
    await screen.findByTestId("rencana-total");
    const { baseline_total, budget } = planJson.plan;
    if (baseline_total > budget) {
      expect(screen.getByTestId("rencana-over")).toHaveTextContent(rp(baseline_total - budget));
    } else {
      expect(screen.getByTestId("rencana-balance")).toHaveTextContent(rp(budget - baseline_total));
    }
  });

  it("marks the budget limit on the bar and never shows a plain full bar when over (Requirement 4.9)", async () => {
    renderRencana();
    await screen.findByTestId("rencana-total");
    const { baseline_total, budget } = planJson.plan;
    expect(screen.getByTestId("envelope-limit")).toHaveTextContent(rp(budget));
    const marker = screen.getByTestId("envelope-marker");
    if (baseline_total > budget) {
      expect(Number(marker.style.left.replace("%", ""))).toBeLessThan(100);
      expect(screen.getByTestId("envelope-overrun")).toBeInTheDocument();
      expect(screen.getByTestId("rencana-over")).toHaveTextContent(rp(baseline_total - budget));
    } else {
      expect(screen.queryByTestId("envelope-overrun")).not.toBeInTheDocument();
    }
  });

  it("keeps the previous decisions and shows a retry error when accept fails", async () => {
    renderRencana();
    await screen.findByTestId("rencana-total");
    const realSet = swapsStore.set;
    const spy = vi.spyOn(swapsStore, "set").mockImplementationOnce(() => {
      throw new Error("storage full");
    });

    await userEvent.click(screen.getByRole("button", { name: "Terima perubahan" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Aksi gagal");
    expect(screen.queryByText(/Perubahan diterapkan/)).not.toBeInTheDocument();
    expect(swapsStore.get().accepted).toEqual([]);
    expect(screen.getByTestId("rencana-total")).toHaveTextContent(rp(planJson.plan.baseline_total));

    spy.mockImplementation(realSet);
    await userEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Perubahan diterapkan");
  });
});
