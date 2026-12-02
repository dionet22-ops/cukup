import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { configureApi } from "../lib/api";
import { formatRupiah } from "../lib/format";
import { moversResponse, planResponse, rankingResponse } from "../lib/schemas";
import { bundleIndex, bundleJson, jsonResponse, liveFetch } from "../test/bundle";
import { BentoCards, BUNDLE_UNAVAILABLE_MESSAGE } from "./BentoCards";

function renderCards() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BentoCards />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function bundleFor(path: string): unknown {
  const key = Object.keys(bundleIndex.entries).find((k) => bundleIndex.entries[k]?.request.path === path);
  if (!key) throw new Error(`no entry for ${path}`);
  return bundleJson(key);
}

describe("BentoCards", () => {
  it("shows exactly four cards in order with values straight from the bundle", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    renderCards();

    const impact = formatRupiah(moversResponse.parse(bundleFor("/api/v1/market/movers")).market.total_impact, "signed");
    const savings = formatRupiah(planResponse.parse(bundleFor("/api/v1/plan")).plan.changes[0]!.savings, "magnitude");

    expect(await screen.findByText(impact)).toBeInTheDocument();
    const cards = screen.getAllByRole("article");
    expect(cards).toHaveLength(4);
    const titles = cards.map((c) => within(c).getByRole("heading", { level: 3 }).textContent);
    expect(titles).toEqual(["Monthly impact", "Why it changed", "One change to consider", "Cost per cook"]);
    // The cost-per-cook value is the engine's `cost_now` of the ranked dish in the bundle.
    const ranked = rankingResponse.parse(bundleFor("/api/v1/dishes/ranking")).ranked;
    const dish = ranked.find((r) => r.recipe_id === "telur_balado") ?? ranked[0]!;
    expect(within(cards[3]!).getByText(formatRupiah(dish.cost_now, "plain"))).toBeInTheDocument();
    expect(await within(cards[2]!).findByText("Potential monthly savings")).toBeInTheDocument();
    expect(within(cards[2]!).getByText(savings)).toBeInTheDocument();
    expect(screen.queryByText(BUNDLE_UNAVAILABLE_MESSAGE)).toBeNull();
  });

  it("shows figure-free placeholders and an unavailable message when the bundle fails to load", async () => {
    configureApi({ fetch: liveFetch(() => jsonResponse("{}", 500)), offlineOnly: false });
    renderCards();

    expect(await screen.findByText(BUNDLE_UNAVAILABLE_MESSAGE)).toBeInTheDocument();
    const cards = screen.getAllByRole("article");
    expect(cards).toHaveLength(4);
    for (const card of cards) {
      expect(card.querySelector("[data-placeholder]")).not.toBeNull();
      expect(card.querySelector("[data-money]")).toBeNull();
      expect(card.textContent).not.toMatch(/\d/);
    }
  });
});
