/**
 * "Bulan ini": the household's dishes ranked by month-over-month cost change (dapur-app task 18,
 * Requirement 4). Order and every number come from the engine responses (ranking, movers, plan).
 *
 * polish-v2 task 6.7 hierarchy: period, one dominant impact card with the top two drivers, one
 * suggestion, per-dish list, money cards, source line.
 */

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";

import { DishIcon } from "../../components/DishIcon";
import { IconArrowDown, IconArrowUp, IconChevron, IconFlat } from "../../components/icons";
import { AuditFooter, Card, EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { CookingBudgetCard, HouseholdCard } from "../../components/MetricCards";
import { MissingPriceSheet } from "../../components/MissingPriceSheet";
import { BentoGrid } from "../../components/bento/BentoGrid";
import { Tile } from "../../components/bento/Tile";
import { DeltaText, EngineLabel, MoneyText, PercentText } from "../../components/money";
import { SourceScope } from "../../components/SourceScope";
import { nameOf, periodLabel, useT } from "../../i18n";
import { getCommodities, getRecipes, postMarketMovers, postPlan, postRanking } from "../../lib/api";
import { driversNet, offsetDrivers, sortedDrivers, topDrivers } from "../../lib/driverSelection";
import { formatRupiah } from "../../lib/format";
import { direction, type Rupiah } from "../../lib/money";
import { groupSlotsByDay } from "../../lib/plan";
import type { Ranking } from "../../lib/schemas";
import { useLanguage } from "../../state/language";
import { deriveActivePlan } from "../../state/activePlan";
import { updateActiveOverrides, useActiveProfile, useActiveSwaps } from "../../state/activeSlot";
import type { Profile } from "../../state/profile";

type RankedDish = Ranking["ranked"][number];

export function useDishRanking(profile: Profile) {
  return useQuery({
    queryKey: ["ranking", profile.province, profile.periodPrev, profile.periodNow, profile.favoriteRecipeIds, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postRanking(profile),
    placeholderData: (previous) => previous,
  });
}

const ICON = { up: IconArrowUp, down: IconArrowDown, flat: IconFlat } as const;

function DishRow({ dish, tags }: { dish: RankedDish; tags: string[] }) {
  const t = useT();
  const lang = useLanguage();
  const dir = direction(dish.delta_rupiah);
  const Icon = ICON[dir];
  const dirWord = t(dir === "up" ? "home.up" : dir === "down" ? "home.down" : "home.flat");
  const name = nameOf(lang, dish);
  return (
    <li>
      <Link
        to={`/app/hidangan/${dish.recipe_id}`}
        aria-label={t("home.open", { name })}
        className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-card p-3"
        data-testid={`dish-${dish.recipe_id}`}
      >
        <DishIcon tags={tags} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{name}</span>
          <span className="text-sm text-ink-soft">
            <MoneyText value={dish.cost_now} /> {t("home.perMeal")}
          </span>
        </span>
        <span
          className={`flex flex-col items-end text-sm font-semibold ${dir === "up" ? "text-up" : dir === "down" ? "text-down" : "text-ink-soft"}`}
        >
          <span className="flex items-center gap-1">
            <Icon width={18} height={18} />
            <span>{dirWord}</span>
          </span>
          <MoneyText value={dish.delta_rupiah} mode="magnitude" />
          {dish.delta_bps ? <PercentText value={dish.delta_bps} mode="magnitude" className="font-normal" /> : null}
        </span>
        <IconChevron width={18} height={18} className="text-ink-soft" />
      </Link>
    </li>
  );
}

function DriverRow({ name, impact }: { name: string; impact: Rupiah }) {
  const dir = direction(impact);
  const Icon = ICON[dir];
  return (
    <li className="flex min-h-11 items-center justify-between gap-2 py-2">
      <span className="font-semibold">{name}</span>
      <span className={`flex items-center gap-1 font-semibold ${dir === "up" ? "text-up" : dir === "down" ? "text-down" : "text-ink-soft"}`}>
        <Icon width={16} height={16} aria-hidden="true" />
        <DeltaText value={impact} kind="rupiah" />
      </span>
    </li>
  );
}

export function BulanIni() {
  const profile = useActiveProfile();
  if (!profile) return null;
  return <BulanIniFor profile={profile} />;
}

function BulanIniFor({ profile }: { profile: Profile }) {
  const t = useT();
  const lang = useLanguage();
  const ranking = useDishRanking(profile);
  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  const commodities = useQuery({ queryKey: ["commodities"], queryFn: getCommodities });
  const [sheetFor, setSheetFor] = useState<string[] | null>(null);
  const [showAll, setShowAll] = useState(false);

  const tagsOf = (recipeId: string) =>
    recipes.data?.data.recipes.find((r) => r.id === recipeId)?.tags ?? [];
  const commodityList = commodities.data?.data.commodities ?? [];
  const commodityName = (id: string) => {
    const c = commodityList.find((x) => x.id === id);
    return nameOf(lang, c ?? { id });
  };

  // Requirement 13.2: after a failed request, a previously loaded ranking is not shown as current.
  const data = ranking.isError ? undefined : ranking.data?.data;

  const movers = useQuery({
    queryKey: ["movers", profile.province, profile.periodPrev, profile.periodNow, profile.favoriteRecipeIds, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postMarketMovers(profile),
  });
  const plan = useQuery({
    queryKey: ["plan", profile.province, profile.periodNow, profile.favoriteRecipeIds, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postPlan(profile),
  });
  const swaps = useActiveSwaps();
  const planData = plan.data?.data.plan;
  // Same derivation as Rencana: the total follows the accepted subset, not the planner's greedy total.
  const active = plan.data ? deriveActivePlan(plan.data.data, [], swaps) : null;

  const market = movers.data?.data.market;
  const drivers = market ? market.movers.map((m) => ({ commodity_id: m.commodity_id, impact: m.impact })) : [];
  const topTwo = topDrivers(drivers, 2);
  const allDrivers = sortedDrivers(drivers);
  const offset = market ? offsetDrivers(drivers, market.total_impact) : null;
  const impactDir = market ? direction(market.total_impact) : "flat";
  const ImpactIcon = ICON[impactDir];

  const firstChange = active?.suggestions[0];
  const suggestionDish = firstChange?.recipe_id
    ? recipes.data?.data.recipes.find((r) => r.id === firstChange.recipe_id)
    : undefined;
  const cooksThisWeek = planData
    ? groupSlotsByDay(planData.slots, profile.plan.slotsPerDay, 0).reduce((n, g) => n + g.slots.length, 0)
    : null;
  const refName = (id: string | null) => {
    if (!id) return "";
    const c = commodityList.find((x) => x.id === id);
    return nameOf(lang, c ?? { id });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t("home.title")}</h1>
        <p className="text-sm text-ink-soft">
          {t("bulanini.period", {
            now: periodLabel(lang, profile.periodNow),
            prev: periodLabel(lang, profile.periodPrev),
          })}
        </p>
      </div>

      {market ? (
        <section
          className="space-y-3 rounded-3xl border border-line bg-card p-4"
          aria-labelledby="bulanini-impact-title"
          data-testid="bulanini-impact"
        >
          <h2 id="bulanini-impact-title" className="text-lg font-bold">
            {t(
              impactDir === "up"
                ? "bulanini.impactTitleUp"
                : impactDir === "down"
                  ? "bulanini.impactTitleDown"
                  : "bulanini.impactTitleFlat",
            )}
          </h2>
          <p
            className={`flex items-center gap-2 text-5xl font-extrabold leading-none ${impactDir === "up" ? "text-up" : impactDir === "down" ? "text-down" : "text-ink-soft"}`}
            data-testid="bulan-rise"
          >
            <ImpactIcon width={32} height={32} aria-hidden="true" />
            <MoneyText value={market.total_impact} mode="magnitude" />
          </p>
          <p className="text-sm text-ink-soft">{t("bulanini.impactNote")}</p>

          <ul className="divide-y divide-line border-y border-line" data-testid="bulanini-top-drivers">
            {topTwo.map((m) => (
              <DriverRow key={m.commodity_id} name={refName(m.commodity_id)} impact={m.impact} />
            ))}
          </ul>

          {offset ? (
            <p className="text-sm text-ink-soft" data-testid="bulanini-offset">
              {t("bulanini.offset", { amount: formatRupiah(offset.amount, "magnitude") })}
            </p>
          ) : null}

          {allDrivers.length > 2 ? (
            <div>
              <button
                type="button"
                aria-expanded={showAll}
                aria-controls="bulanini-all-drivers"
                onClick={() => setShowAll((v) => !v)}
                className="min-h-11 rounded-xl px-1 text-sm font-semibold text-brand underline"
              >
                {showAll ? t("bulanini.hideDrivers") : t("bulanini.allDrivers")}
              </button>
              {showAll ? (
                <div id="bulanini-all-drivers" data-testid="bulanini-all-drivers">
                  <ul className="divide-y divide-line">
                    {allDrivers.map((m) => (
                      <DriverRow key={m.commodity_id} name={refName(m.commodity_id)} impact={m.impact} />
                    ))}
                  </ul>
                  <p className="flex items-center justify-between gap-2 border-t border-line pt-2 text-sm font-semibold">
                    <span>{t("bulanini.driversTotal")}</span>
                    <span data-testid="bulanini-drivers-total">
                      <DeltaText value={driversNet(allDrivers)} kind="rupiah" />
                    </span>
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {firstChange ? (
        <section
          className="space-y-2 rounded-3xl bg-brand-soft p-4"
          aria-labelledby="bulanini-suggest-title"
          data-testid="bulanini-suggestion"
        >
          <h2 id="bulanini-suggest-title" className="text-base font-semibold">
            {t("bulanini.suggestTitle")}
          </h2>
          <p className="text-3xl font-extrabold text-brand">
            {firstChange.from_commodity && firstChange.to_commodity
              ? `${refName(firstChange.from_commodity)} \u2192 ${refName(firstChange.to_commodity)}`
              : lang === "en"
                ? firstChange.description_en
                : firstChange.description_id}
          </p>
          {suggestionDish ? (
            <p className="text-sm text-ink-soft">{t("bulanini.suggestFrom", { name: nameOf(lang, suggestionDish) })}</p>
          ) : null}
          <p className="pt-1 text-sm font-semibold">{t("bulanini.potential")}</p>
          <p className="text-4xl font-extrabold text-brand" data-testid="bulanini-potential">
            <MoneyText value={firstChange.savings} mode="magnitude" />
          </p>
          <Link
            to="/app/rencana"
            className="flex min-h-12 items-center justify-center rounded-2xl bg-brand px-4 font-semibold text-brand-ink"
          >
            {t("bulanini.view")}
          </Link>
        </section>
      ) : null}

      <Card title={t("bulanini.perDish")} headingLevel={2} action={<EngineLabel />}>
        {ranking.isPending ? <Skeleton lines={5} /> : null}
        {ranking.isError ? <ErrorState error={ranking.error} onRetry={() => ranking.refetch()} /> : null}
        {data && data.ranked.length === 0 && data.unpriced.length === 0 ? <EmptyState>{t("home.empty")}</EmptyState> : null}
        {data ? (
          <ol className="space-y-2" aria-label={t("home.title")}>
            {data.ranked.map((dish) => (
              <DishRow key={dish.recipe_id} dish={dish} tags={tagsOf(dish.recipe_id)} />
            ))}
          </ol>
        ) : null}
      </Card>

      {data && data.unpriced.length > 0 ? (
        <Card title={t("home.unpricedTitle")} headingLevel={2}>
          <ul className="space-y-3" data-testid="unpriced">
            {data.unpriced.map((dish) => (
              <li key={dish.recipe_id} className="flex items-center justify-between gap-3">
                <span className="flex flex-col">
                  <span className="font-medium">{nameOf(lang, dish)}</span>
                  <span className="text-sm text-ink-soft">
                    {t("home.unpricedBody", { names: dish.commodity_ids.map(commodityName).join(", ") })}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setSheetFor(dish.commodity_ids)}
                  className="min-h-11 shrink-0 rounded-xl border border-edge px-3 font-medium"
                >
                  {t("home.enterPrice")}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {active || cooksThisWeek !== null ? (
        <BentoGrid>
          {active ? (
            <>
              <CookingBudgetCard profile={profile} planTotal={active.totalForDisplay} testId="bulan-cooking" />
              <HouseholdCard profile={profile} planTotal={active.totalForDisplay} testId="bulan-household" />
            </>
          ) : null}
          {cooksThisWeek !== null ? (
            <Tile variant="white" to="/app/minggu" className="space-y-1">
              <p className="text-xl font-bold" data-testid="bulan-cooks">
                {cooksThisWeek}
                {"\u00D7"}
              </p>
              <p className="text-sm text-ink-soft">{t("bulan.cooks")}</p>
            </Tile>
          ) : null}
        </BentoGrid>
      ) : null}

      {data ? <SourceScope scope={data.province} period={data.period} /> : null}
      <p className="text-xs text-ink-soft" data-testid="bulanini-source">
        {t("bulanini.source", { period: periodLabel(lang, profile.periodNow) })}
        <br />
        {t("bulanini.sourceLocal")}
      </p>

      {data ? (
        <AuditFooter
          items={[
            { label: "now", snapshotId: data.price_snapshot_id, period: data.period, province: data.province },
            { label: "prev", snapshotId: data.price_snapshot_id_prev, period: data.period_prev, province: data.province },
          ]}
        />
      ) : null}

      {sheetFor ? (
        <MissingPriceSheet
          commodityIds={sheetFor}
          commodities={commodityList}
          onClose={() => setSheetFor(null)}
          onSave={(overrides) => {
            updateActiveOverrides((current) => ({ ...current, ...overrides }));
            setSheetFor(null);
          }}
        />
      ) : null}
    </div>
  );
}
