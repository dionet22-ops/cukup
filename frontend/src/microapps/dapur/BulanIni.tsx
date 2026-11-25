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
import { EngineLabel, MoneyText, PercentText } from "../../components/money";
import { nameOf, periodLabel, useT } from "../../i18n";
import { getCommodities, getRecipes, postRanking } from "../../lib/api";
import { direction } from "../../lib/money";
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
        to={`/hidangan/${dish.recipe_id}`}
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
