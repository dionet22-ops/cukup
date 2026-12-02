/**
 * Landing bento cards (polish-v2 task 8.2, Requirements 10.9, 10.10, 10.11).
 * Exactly four cards, in order: monthly impact, why it changed, one change to consider,
 * cost per cook (super app story, UX fix 7). Every value is read from the Demo_Bundle through the typed API client
 * and only formatted here. Nothing is computed. English only.
 */

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { DeltaText, MoneyText } from "../components/money";
import { Tile } from "../components/bento/Tile";
import { periodLabel } from "../i18n";
import {
  getCommodities,
  getDemoHousehold,
  postMarketMovers,
  postPlan,
  postRanking,
} from "../lib/api";
import { type Profile, profileFromDemo } from "../state/profile";

export const BUNDLE_UNAVAILABLE_MESSAGE = "Demo figures are not available right now.";

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("query ran before its input was ready");
  return value;
}

export function useBentoCardsData() {
  const household = useQuery({ queryKey: ["bento", "household"], queryFn: getDemoHousehold, retry: false });
  const profile: Profile | null = useMemo(
    () => (household.data ? profileFromDemo(household.data.data.household) : null),
    [household.data],
  );
  const ready = profile !== null;
  const commodities = useQuery({ queryKey: ["bento", "commodities"], queryFn: getCommodities, retry: false });
  const movers = useQuery({
    queryKey: ["bento", "movers", profile],
    queryFn: () => postMarketMovers(need(profile)),
    enabled: ready,
    retry: false,
  });
  const plan = useQuery({
    queryKey: ["bento", "plan", profile],
    queryFn: () => postPlan(need(profile)),
    enabled: ready,
    retry: false,
  });
  const ranking = useQuery({
    queryKey: ["bento", "ranking", profile],
    queryFn: () => postRanking(need(profile)),
    enabled: ready,
    retry: false,
  });

  const failed = [household, commodities, movers, plan, ranking].some((q) => q.isError);
  return {
    failed,
    profile,
    commodities: commodities.data?.data.commodities ?? [],
    movers: movers.data?.data.market ?? null,
    plan: plan.data?.data.plan ?? null,
    dishes: ranking.data?.data.ranked ?? [],
  };
}

/** Figure-free placeholder: no digits, hidden from assistive technology. */
function Placeholder() {
  return <span aria-hidden="true" data-placeholder="true" className="block h-6 w-24 rounded bg-line" />;
}

function CardTitle({ children }: { children: string }) {
  return <h3 className="text-sm font-bold text-ink-soft">{children}</h3>;
}

export function BentoCards() {
  const d = useBentoCardsData();
  // On failure every card shows a placeholder, whatever was partly loaded.
  const ok = !d.failed;
  const { profile, movers, plan, dishes } = d;
  const cookDish = ok ? (dishes.find((x) => x.recipe_id === "telur_balado") ?? dishes[0] ?? null) : null;
  const commodityName = (id: string) => d.commodities.find((c) => c.id === id)?.name_en ?? id;
  const drivers = ok && movers ? movers.movers.slice(0, 3) : [];
  const change = ok && plan ? (plan.changes[0] ?? null) : null;

  return (
    <section aria-label="Demo highlights" data-testid="bento-cards" className="flex min-w-0 flex-col gap-3">
      {d.failed ? (
        <p role="status" className="text-sm text-ink-soft">
          {BUNDLE_UNAVAILABLE_MESSAGE}
        </p>
      ) : null}
      <div data-testid="bento-cards-grid" className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 [&>*]:min-w-0">
        <Tile as="article" className="flex flex-col gap-2">
          <CardTitle>Monthly impact</CardTitle>
          {ok && movers && profile ? (
            <>
              <p className="text-3xl font-extrabold">
                <DeltaText value={movers.total_impact} kind="rupiah" />
              </p>
              <p className="text-sm text-ink-soft">vs {periodLabel("en", profile.periodPrev)}</p>
            </>
          ) : (
            <Placeholder />
          )}
        </Tile>

        <Tile as="article" className="flex flex-col gap-2">
          <CardTitle>Why it changed</CardTitle>
          {ok && movers ? (
            <ul className="space-y-1 text-sm" aria-label="Price movers">
              {drivers.map((m) => (
                <li key={m.commodity_id} className="flex items-center justify-between gap-2">
                  <span>{commodityName(m.commodity_id)}</span>
                  <DeltaText value={m.impact} kind="rupiah" />
                </li>
              ))}
            </ul>
          ) : (
            <Placeholder />
          )}
        </Tile>

        <Tile as="article" className="flex flex-col gap-2">
          <CardTitle>One change to consider</CardTitle>
          {ok && plan ? (
            change ? (
              <>
                <p className="font-semibold">{change.from_commodity && change.to_commodity ? `${commodityName(change.from_commodity)} \u2192 ${commodityName(change.to_commodity)}` : "One ingredient swap"}</p>
                <p className="text-sm text-ink-soft">Potential monthly savings</p>
                <p className="text-2xl font-extrabold">
                  <MoneyText value={change.savings} mode="magnitude" />
                </p>
              </>
            ) : (
              <p className="text-sm text-ink-soft">No change needed this month.</p>
            )
          ) : (
            <Placeholder />
          )}
        </Tile>

        <Tile as="article" className="flex flex-col gap-2">
          <CardTitle>Cost per cook</CardTitle>
          {cookDish ? (
            <>
              <p className="text-sm text-ink-soft">{cookDish.name_id}, per family meal</p>
              <p className="text-2xl font-extrabold">
                <MoneyText value={cookDish.cost_now} />
              </p>
            </>
          ) : (
            <Placeholder />
          )}
        </Tile>
      </div>
    </section>
  );
}
