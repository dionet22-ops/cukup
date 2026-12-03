/** superapp-v1 task 3.1: dish detail ingredients, portions and Engine costs (Requirements 11.1-11.3, 11.5, 11.6). */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { configureApi, scheduleCostBody } from "../../lib/api";
import { keyFor } from "../../lib/canonical";
import { formatRupiah } from "../../lib/format";
import { rupiahFromApi } from "../../lib/money";
import { profileStore } from "../../state/profile";
import { bundleJson, demoProfile, jsonResponse, liveFetch, offlineFetch } from "../../test/bundle";
import { DishIngredients, portionsFromParam } from "./DishIngredients";

const RECIPE = "telur_balado";

interface Line {
  commodity_id: string;
  qty_family_base: number;
  cost: number | null;
  price_per_ref_unit: number | null;
  source_tag: string | null;
  badge?: string;
}
interface CostBody {
  period: string;
  slots: { cost: number; complete: boolean; missing_commodity_ids: string[]; lines: Line[] }[];
}

function costKey(portions: number): string {
  return keyFor(
    "POST",
    "/api/v1/schedule/cost",
    scheduleCostBody(demoProfile(), [{ date: "2026-11-02", meal: "siang", recipeId: RECIPE, portions }]),
  );
}
const bundled = (portions: number) => bundleJson(costKey(portions)) as CostBody;

function Probe() {
  const location = useLocation();
  return <p data-testid="search">{location.search}</p>;
}

function renderDetail(search: string, recipeId: string = RECIPE) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/app/hidangan/${RECIPE}${search}`]}>
        <DishIngredients
          profile={demoProfile()}
          recipeId={recipeId}
          dishName="Telur Balado"
          commodityName={(id) => `nama:${id}`}
        />
        <Probe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => profileStore.set(null));
afterEach(() => profileStore.set(null));

describe("portionsFromParam", () => {
  it("accepts whole numbers 1..20 and falls back to 1", () => {
    expect(portionsFromParam("4")).toBe(4);
    expect([null, "0", "21", "-1", "2.5", "abc", ""].map(portionsFromParam)).toEqual([1, 1, 1, 1, 1, 1, 1]);
  });
});

describe("DishIngredients", () => {
  it("shows the Engine total, quantities, per-ingredient cost, source badge and price period", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    renderDetail("?portions=1&slot=2026-11-02:siang");
    const data = bundled(1);
    const slot = data.slots[0]!;
    const list = await screen.findByTestId("ingredient-lines");
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(slot.lines.length);
    expect(within(screen.getByTestId("detail-total")).getByText(formatRupiah(rupiahFromApi(slot.cost)))).toBeInTheDocument();
    const first = slot.lines[0]!;
    const row = within(rows[0]!);
    expect(row.getByText(`nama:${first.commodity_id}`)).toBeInTheDocument();
    expect(row.getByText(formatRupiah(rupiahFromApi(first.cost ?? 0)))).toBeInTheDocument();
    expect(row.getByText(/Harga November 2026/)).toBeInTheDocument();
    expect(list.querySelector(`[data-badge="${first.badge}"]`)).not.toBeNull();
    expect(screen.getByText("Siang")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Telur Balado" })).toBeInTheDocument();
  });

  it("requests the Engine again when the portions change and does not scale numbers itself", async () => {
    const fetchImpl = liveFetch();
    configureApi({ fetch: fetchImpl, offlineOnly: false });
    renderDetail("?portions=1");
    await screen.findByTestId("ingredient-lines");
    expect(fetchImpl.calls).toContain(costKey(1));
    await userEvent.click(screen.getByRole("button", { name: "Tambah porsi keluarga" }));
    expect(screen.getByTestId("search")).toHaveTextContent("portions=2");
    const expected = bundled(2).slots[0]!.cost;
    expect(
      await within(screen.getByTestId("detail-total")).findByText(formatRupiah(rupiahFromApi(expected))),
    ).toBeInTheDocument();
    expect(fetchImpl.calls).toContain(costKey(2));
  });

  it("shows 'harga belum ada' and 'Estimasi belum lengkap' for an unpriced ingredient, never zero", async () => {
    const data = bundled(1);
    const slot = data.slots[0]!;
    const lines = slot.lines.map((l, i) =>
      i === 0 ? { ...l, cost: null, price_per_ref_unit: null, source_tag: null, badge: undefined } : l,
    );
    const broken = {
      ...data,
      slots: [{ ...slot, complete: false, missing_commodity_ids: [slot.lines[0]!.commodity_id], lines }],
    };
    configureApi({
      fetch: liveFetch((key) => (key === costKey(1) ? jsonResponse(JSON.stringify(broken)) : undefined)),
      offlineOnly: false,
    });
    renderDetail("?portions=1");
    const list = await screen.findByTestId("ingredient-lines");
    expect(within(list).getByText("harga belum ada")).toBeInTheDocument();
    expect(within(screen.getByTestId("detail-total")).getByText("Estimasi belum lengkap")).toBeInTheDocument();
    expect(screen.queryByText(/Rp\s?0(?!\d)/)).toBeNull();
  });

  it("demo mode answers every portions value the control offers and shows the offline message for an unbundled dish", async () => {
    configureApi({ fetch: offlineFetch(), offlineOnly: true });
    for (const portions of [1, 4, 20]) {
      const { unmount } = renderDetail(`?portions=${portions}`);
      expect(await screen.findByTestId("ingredient-lines")).toBeInTheDocument();
      unmount();
    }
    renderDetail("?portions=4", "dish_not_in_bundle");
    expect(await screen.findByRole("alert")).toHaveTextContent("Perlu koneksi untuk data ini.");
    expect(screen.queryByTestId("detail-total")).toBeNull();
  });
});
