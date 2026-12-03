/**
 * Landing page data (bento-ui task 6.2, Requirements 6.4 and 17.1). Every value comes from the
 * typed API client, which answers from the demo bundle offline, for the fictional demo family.
 * Nothing is computed here: values are read and handed to the display components.
 */

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import {
  getCommodities,
  getDemoHousehold,
  postDelta,
  postMarketMovers,
  postPlan,
  postRanking,
} from "../lib/api";
import { type Profile, profileFromDemo } from "../state/profile";

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("query ran before its input was ready");
  return value;
}

export function useLandingData() {
  const household = useQuery({ queryKey: ["landing", "household"], queryFn: getDemoHousehold });
  const profile: Profile | null = useMemo(
    () => (household.data ? profileFromDemo(household.data.data.household) : null),
    [household.data],
  );
  const ready = profile !== null;

  const commodities = useQuery({ queryKey: ["landing", "commodities"], queryFn: getCommodities });
  const movers = useQuery({
    queryKey: ["landing", "movers", profile],
    queryFn: () => postMarketMovers(need(profile)),
    enabled: ready,
  });
  const plan = useQuery({
    queryKey: ["landing", "plan", profile],
    queryFn: () => postPlan(need(profile)),
    enabled: ready,
  });
  const ranking = useQuery({
    queryKey: ["landing", "ranking", profile],
    queryFn: () => postRanking(need(profile)),
    enabled: ready,
  });
  const topDish = ranking.data?.data.ranked[0] ?? null;
  const dishes = ranking.data?.data.ranked ?? [];
  const delta = useQuery({
    queryKey: ["landing", "delta", profile, topDish?.recipe_id],
    queryFn: () => postDelta(need(profile), need(topDish).recipe_id),
    enabled: ready && topDish !== null,
  });

  return {
    profile,
    commodities: commodities.data?.data.commodities ?? [],
    movers: movers.data?.data ?? null,
    plan: plan.data?.data ?? null,
    topDish,
    dishes,
    delta: delta.data?.data ?? null,
  };
}

export type LandingData = ReturnType<typeof useLandingData>;
