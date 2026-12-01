/**
 * "Detail hidangan" (bento-ui Requirement 11): why one dish changed cost between two months.
 * Every number comes from POST /dishes/{id}/delta; the explanation comes from POST /explain.
 * The screen only formats integers. Driver bar widths are a layout ratio of the engine
 * contributions (plain integer percent of the largest one), never a displayed amount.
 */

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router";

import { BentoGrid } from "../../components/bento/BentoGrid";
import { Island } from "../../components/bento/Island";
import { Tile } from "../../components/bento/Tile";
import { HargaSheet } from "../../components/HargaSheet";
import { AuditFooter, EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { DeltaText, MoneyText, PercentText } from "../../components/money";
import { Badge } from "../../components/SourceBadge";
import { SourceScope } from "../../components/SourceScope";
import { nameOf, useT } from "../../i18n";
import { getCommodities, getPrices, getRecipes, postDelta, postExplain, postSwaps } from "../../lib/api";
import { barWidths } from "../../lib/driverBars";
import { direction } from "../../lib/money";
import type { Badge as BadgeSource } from "../../lib/schemas";
import { useLanguage } from "../../state/language";
import { useActiveProfile } from "../../state/activeSlot";
import type { Profile } from "../../state/profile";
import { DishIngredients } from "./DishIngredients";

interface RawDriver {
  commodity_id: string;
  contribution: number;
}

export function DetailHidangan() {
  const profile = useActiveProfile();
  const { recipeId = "" } = useParams();
  if (!profile) return null;
  return <DetailFor profile={profile} recipeId={recipeId} />;
}

function DetailFor({ profile, recipeId }: { profile: Profile; recipeId: string }) {
  const t = useT();
  const lang = useLanguage();
  const [sheetFor, setSheetFor] = useState<string | null>(null);

  const delta = useQuery({
    queryKey: ["delta", recipeId, profile.province, profile.periodPrev, profile.periodNow, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postDelta(profile, recipeId),
    placeholderData: (previous) => previous,
  });
  const swaps = useQuery({
    queryKey: ["swaps", recipeId, profile.province, profile.periodNow, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postSwaps(profile, recipeId),
  });
  const commodities = useQuery({ queryKey: ["commodities"], queryFn: getCommodities });
  const prices = useQuery({
    queryKey: ["prices", profile.province, profile.periodNow],
    queryFn: () => getPrices(profile.province, profile.periodNow),
  });

  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  const recipeInfo = recipes.data?.data.recipes.find((r) => r.id === recipeId);

  const result = delta.data;
  const d = result?.data.delta;
  const commodityList = commodities.data?.data.commodities ?? [];
  const priceRows = prices.data?.data.prices ?? [];
  const commodityName = (id: string) => {
    const c = commodityList.find((x) => x.id === id);
    return nameOf(lang, c ?? { id });
  };
  const badgeOf = (id: string): BadgeSource => {
    if (profile.overrides[id] !== undefined) return "yours";
    return priceRows.find((p) => p.commodity_id === id)?.badge ?? "official";
  };

  const rawDelta = (result?.raw as { delta?: { drivers?: RawDriver[] } } | undefined)?.delta;
  const rawDrivers = rawDelta?.drivers ?? [];
  const widths = barWidths(rawDrivers.map((r) => r.contribution));
  const recipeName = result ? (lang === "en" ? result.data.recipe_name_en : result.data.recipe_name_id) : "";

  // Facts for the explainer are the engine's own JSON plus display names (strings only).
  const facts = rawDelta
    ? {
        ...rawDelta,
        recipe_name: recipeName,
        drivers: rawDrivers.map((r) => ({ ...r, commodity_name: commodityName(r.commodity_id) })),
      }
    : null;
  const explain = useQuery({
    queryKey: ["explain", "dish_delta", recipeId, lang, result?.data.price_snapshot_id, result?.data.price_snapshot_id_prev, profile.overrides, commodityList.length],
    queryFn: () => postExplain("dish_delta", facts, lang),
    enabled: facts !== null && !commodities.isPending,
  });

  const scopeMeta = result?.data ?? null;
  const topSwap = swaps.data?.data.swaps[0];
  const sheetPrice = sheetFor ? priceRows.find((p) => p.commodity_id === sheetFor) : undefined;
  const topDriverId = d?.drivers[0]?.commodity_id ?? null;
  const dir = d ? direction(d.delta_rupiah) : "flat";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/app/dapur" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 font-medium">
          {t("detail.back")}
        </Link>
        <h1 className="text-2xl font-bold">{recipeName || t("detail.title")}</h1>
        {scopeMeta ? <SourceScope scope={scopeMeta.province} period={scopeMeta.period} className="basis-full" /> : null}
      </div>

      <DishIngredients
        profile={profile}
        recipeId={recipeId}
        dishName={recipeName || (recipeInfo ? nameOf(lang, recipeInfo) : recipeId)}
        tags={recipeInfo?.tags}
        commodityName={commodityName}
      />

      {delta.isPending ? <Skeleton lines={4} /> : null}
      {delta.isError && !result ? <ErrorState error={delta.error} onRetry={() => delta.refetch()} /> : null}

      {result && d ? (
        <>
          <BentoGrid>
            <Tile
              variant="colored"
              color={dir === "down" ? "green" : "coral"}
              span={2}
              className="h-fit self-start"
            >
              <p className="text-sm font-semibold">{t("detail.title")}</p>
              <p className="text-xs" data-testid="detail-period">
                {t("detail.period", { prev: result.data.period_prev, now: result.data.period })} ·{" "}
                {t("detail.basis")}
              </p>
              <p className="mt-2 flex flex-wrap items-baseline gap-2 text-lg">
                <span className="flex flex-col">
                  <span className="text-xs">{t("detail.before")}</span>
                  <MoneyText value={d.cost_prev} className="text-xl font-bold" />
                </span>
                <span aria-hidden="true">{"\u2192"}</span>
                <span className="flex flex-col">
                  <span className="text-xs">{t("detail.after")}</span>
                  <MoneyText value={d.cost_now} className="text-2xl font-extrabold" />
                </span>
              </p>
              <p className="mt-2 text-sm font-semibold">{t("detail.change")}</p>
              <p className="flex flex-wrap items-baseline gap-3 text-lg font-bold">
                <DeltaText value={d.delta_rupiah} kind="rupiah" />
                {d.delta_bps ? <DeltaText value={d.delta_bps} kind="percent" /> : null}
              </p>
              {d.delta_bps ? (
                <p className="text-sm" data-testid="exact-bps">
                  {t("detail.exact", { bps: "" }).trimEnd()} <PercentText value={d.delta_bps} mode="signed" />
                </p>
              ) : null}
            </Tile>

            <Tile variant="white" span={2}>
              <h2 className="text-lg font-semibold">{t("detail.drivers")}</h2>
              {d.drivers.length === 0 ? (
                <EmptyState>{t("home.empty")}</EmptyState>
              ) : (
                <ul className="mt-3 space-y-3" data-testid="drivers">
                  {d.drivers.map((driver, i) => {
                    const up = direction(driver.contribution) === "up";
                    return (
                      <li key={driver.commodity_id}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{commodityName(driver.commodity_id)}</span>
                            <Badge source={badgeOf(driver.commodity_id)} />
                          </span>
                          <DeltaText
                            value={driver.contribution}
                            kind="rupiah"
                            className={`shrink-0 ${up ? "text-up" : "text-down"}`}
                          />
                        </div>
                        <div className="mt-1 h-2 w-full rounded-full bg-line/60" aria-hidden="true">
                          <div
                            className={`h-2 rounded-full ${up ? "bg-up" : "bg-down"}`}
                            style={{ width: `${widths[i] ?? 0}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Tile>

            <Tile variant="white" span={2}>
              <h2 className="text-lg font-semibold">{t("detail.why")}</h2>
              {explain.isPending ? <Skeleton lines={2} /> : null}
              {explain.isError ? <ErrorState error={explain.error} onRetry={() => explain.refetch()} /> : null}
              {explain.data ? (
                <p className="mt-2" data-testid="explanation">
                  {explain.data.data.text}
                </p>
              ) : null}
            </Tile>

            <Tile variant="colored" color="green" span={2}>
              {topSwap ? (
                <p className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                  <span>
                    {commodityName(topSwap.from_commodity)} {"\u2192"} {commodityName(topSwap.to_commodity)}
                  </span>
                  <MoneyText value={topSwap.savings} mode="magnitude" className="font-bold" />
                </p>
              ) : null}
              <Link
                to="/app/rencana"
                className="inline-flex min-h-11 items-center font-semibold text-white underline"
              >
                {t("detail.swapLink")}
              </Link>
            </Tile>
          </BentoGrid>

          {topDriverId ? (
            <Island dot tone={dir === "up" ? "up" : "save"}>
              <button
                type="button"
                onClick={() => setSheetFor(topDriverId)}
                className="min-h-11 text-left font-semibold text-white underline"
              >
                {t("detail.marketDiffers")}
              </button>
            </Island>
          ) : null}

          <AuditFooter
            items={[
              { label: "now", snapshotId: result.data.price_snapshot_id, period: result.data.period, province: result.data.province },
              { label: "prev", snapshotId: result.data.price_snapshot_id_prev, period: result.data.period_prev, province: result.data.province },
            ]}
          />
        </>
      ) : null}

      {sheetFor ? (
        <HargaSheet
          commodityId={sheetFor}
          name={commodityName(sheetFor)}
          officialPrice={sheetPrice?.price_per_ref_unit ?? null}
          officialSource={sheetPrice?.badge === "reference_estimate" ? "reference_estimate" : "official"}
          unit={commodityList.find((x) => x.id === sheetFor)?.base_unit}
          onClose={() => setSheetFor(null)}
        />
      ) : null}
    </div>
  );
}
