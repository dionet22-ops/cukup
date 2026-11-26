/**
 * "Bulan ini": the household's dishes ranked by month-over-month cost change (dapur-app task 18,
 * Requirement 4). Order and every number come from POST /dishes/ranking.
 */

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";

import { DishIcon } from "../../components/DishIcon";
import { IconArrowDown, IconArrowUp, IconChevron, IconFlat } from "../../components/icons";
import { AuditFooter, Card, EmptyState, ErrorState, SavedNote, Skeleton } from "../../components/layout";
import { MissingPriceSheet } from "../../components/MissingPriceSheet";
import { BentoGrid } from "../../components/bento/BentoGrid";
import { Island } from "../../components/bento/Island";
import { Tile } from "../../components/bento/Tile";
import { DeltaText, EngineLabel, MoneyText, PercentText } from "../../components/money";
import { nameOf, periodLabel, useT } from "../../i18n";
import { getCommodities, getRecipes, postBreathingRoom, postMarketMovers, postPlan, postRanking } from "../../lib/api";
import { formatRupiah } from "../../lib/format";
import { direction } from "../../lib/money";
import { groupSlotsByDay } from "../../lib/plan";
import type { Ranking } from "../../lib/schemas";
import { useLanguage } from "../../state/language";
import { type Profile, profileStore, useProfile } from "../../state/profile";

type RankedDish = Ranking["ranked"][number];

export function useDishRanking(profile: Profile) {
  return useQuery({
    queryKey: ["ranking", profile.province, profile.periodPrev, profile.periodNow, profile.favoriteRecipeIds, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postRanking(profile),
    placeholderData: (previous) => previous,
  });
}

const ARROW = { up: "\u25B2", down: "\u25BC", flat: "\u2013" } as const;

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

export function BulanIni() {
  const profile = useProfile();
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

  const tagsOf = (recipeId: string) =>
    recipes.data?.data.recipes.find((r) => r.id === recipeId)?.tags ?? [];
  const commodityList = commodities.data?.data.commodities ?? [];
  const commodityName = (id: string) => {
    const c = commodityList.find((x) => x.id === id);
    return c ? nameOf(lang, c) : id;
  };

  const data = ranking.data?.data;

  const movers = useQuery({
    queryKey: ["movers", profile.province, profile.periodPrev, profile.periodNow, profile.favoriteRecipeIds, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postMarketMovers(profile),
  });
  const plan = useQuery({
    queryKey: ["plan", profile.province, profile.periodNow, profile.favoriteRecipeIds, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postPlan(profile),
  });
  const planData = plan.data?.data.plan;
  const hasIncome = Boolean(profile.income && profile.installments);
  const room = useQuery({
    queryKey: ["breathing-room", profile.income, profile.installments, profile.foodBudget, profile.laukSayurEnvelope, planData?.total],
    queryFn: () => postBreathingRoom(profile, planData!.total),
    enabled: hasIncome && Boolean(planData),
  });

  const market = movers.data?.data.market;
  const topMovers = market ? market.movers.slice(0, 2) : [];
  const firstChange = planData?.changes[0];
  const cooksThisWeek = planData
    ? groupSlotsByDay(planData.slots, profile.plan.slotsPerDay, 0).reduce((n, g) => n + g.slots.length, 0)
    : null;
  const topDish = data?.ranked[0];
  const topDishUp = topDish?.delta_bps && direction(topDish.delta_bps) === "up" ? topDish : null;
  const roomData = room.data?.data.breathing_room;
  const refName = (id: string | null) => {
    if (!id) return "";
    const c = commodityList.find((x) => x.id === id);
    return c ? nameOf(lang, c) : id;
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t("home.title")}</h1>
        <p className="text-sm text-ink-soft">
          {t("period.range", {
            prev: periodLabel(lang, profile.periodPrev),
            now: periodLabel(lang, profile.periodNow),
          })}
        </p>
      </div>

      <BentoGrid>
        {market ? (
          <div className="col-span-2 min-[760px]:col-span-4">
            <Island dot tone={direction(market.total_impact) === "down" ? "save" : "up"}>
              {t("bulan.vs", {
                dir: ARROW[direction(market.total_impact)],
                amount: formatRupiah(market.total_impact, "magnitude"),
                month: periodLabel(lang, profile.periodPrev),
              })}
            </Island>
          </div>
        ) : null}

        {market ? (
          <Tile variant="brand" span={2} className="space-y-2">
            <h2 className="text-xl font-bold" data-testid="bulan-rise">
              {t("bulan.rise", { amount: formatRupiah(market.total_impact, "magnitude") })}
            </h2>
            <p className="text-sm">{t("bulan.topMovers")}</p>
            <ul className="space-y-1">
              {topMovers.map((m) => (
                <li key={m.commodity_id} className="flex justify-between gap-2 text-sm font-semibold">
                  <span>{refName(m.commodity_id)}</span>
                  <DeltaText value={m.impact} kind="rupiah" />
                </li>
              ))}
            </ul>
          </Tile>
        ) : null}

        {firstChange ? (
          <Tile variant="colored" color="purple" span={2} to="/app/rencana" className="space-y-2">
            <Island dot tone="save">
              {firstChange.from_commodity && firstChange.to_commodity
                ? t("bulan.swapTile", { to: refName(firstChange.to_commodity), from: refName(firstChange.from_commodity) })
                : lang === "en"
                  ? firstChange.description_en
                  : firstChange.description_id}
            </Island>
            <p className="text-sm font-semibold">
              {t("bulan.swapSaves", { amount: formatRupiah(firstChange.savings, "magnitude") })}
            </p>
            <p className="text-sm">{t("bulan.openPlan")}</p>
          </Tile>
        ) : null}

        {cooksThisWeek !== null ? (
          <Tile variant="white" to="/app/minggu" className="space-y-1">
            <p className="text-3xl font-extrabold" data-testid="bulan-cooks">
              {cooksThisWeek}
              {"\u00D7"}
            </p>
            <p className="text-sm text-ink-soft">{t("bulan.cooks")}</p>
          </Tile>
        ) : null}

        {topDishUp?.delta_bps ? (
          <Tile variant="white" to={`/app/hidangan/${topDishUp.recipe_id}`} className="space-y-1">
            <p className="text-2xl font-extrabold text-up" data-testid="bulan-top-dish">
              <DeltaText value={topDishUp.delta_bps} kind="percent" />
            </p>
            <p className="text-sm text-ink-soft">{t("bulan.topDish", { name: nameOf(lang, topDishUp) })}</p>
          </Tile>
        ) : null}

        {roomData ? (
          <Tile variant="colored" color="teal" span={2} className="space-y-1">
            <p className="text-sm">{t("bulan.envelope")}</p>
            <p className="text-2xl font-extrabold" data-testid="bulan-envelope">
              {direction(roomData.over_by) === "up"
                ? t("bulan.envelopeOver", { amount: formatRupiah(roomData.over_by, "magnitude") })
                : t("bulan.envelopeLeft", { amount: formatRupiah(roomData.remaining, "magnitude") })}
            </p>
          </Tile>
        ) : null}
      </BentoGrid>

      <Card title={t("home.subtitle")} headingLevel={2} action={<EngineLabel />}>
        {ranking.isPending ? <Skeleton lines={5} /> : null}
        {ranking.isError && !data ? <ErrorState error={ranking.error} onRetry={() => ranking.refetch()} /> : null}
        {ranking.isError && data ? <SavedNote /> : null}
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
                  className="min-h-11 shrink-0 rounded-xl border border-line px-3 font-medium"
                >
                  {t("home.enterPrice")}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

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
            profileStore.update((p) => (p ? { ...p, overrides: { ...p.overrides, ...overrides } } : p));
            setSheetFor(null);
          }}
        />
      ) : null}
    </div>
  );
}
