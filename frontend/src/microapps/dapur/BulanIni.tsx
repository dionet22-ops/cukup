/**
 * "Bulan ini" / "Harga & tukar": the household's dishes ranked by month-over-month cost change
 * (dapur-app task 18, Requirement 4). Order and every number come from the engine responses
 * (ranking, movers, plan).
 *
 * polish-v2 task 6.7 hierarchy, restyled for buku-resep batch B: period, one dominant impact card
 * with per-ingredient bars, one swap card with Terima / Tetap, the dark monthly-estimate card with
 * the budget bar, the per-dish list with photos, source line.
 */

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";

import { DishImage } from "../../components/DishImage";
import { IconArrowDown, IconArrowUp, IconFlat } from "../../components/icons";
import { AuditFooter, EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { MissingPriceSheet } from "../../components/MissingPriceSheet";
import { DeltaText, EngineLabel, MoneyText, PercentText } from "../../components/money";
import { SourceScope } from "../../components/SourceScope";
import { Card, SectionTitle } from "../../components/ui";
import { nameOf, periodLabel, useT } from "../../i18n";
import { getCommodities, getRecipes, postMarketMovers, postPlan, postRanking } from "../../lib/api";
import { driversNet, offsetDrivers, sortedDrivers, topDrivers } from "../../lib/driverSelection";
import { dishName } from "../../lib/displayName";
import { envelopeBar } from "../../lib/envelopeBar";
import { formatRupiah } from "../../lib/format";
import { direction, type Rupiah } from "../../lib/money";
import { groupSlotsByDay } from "../../lib/plan";
import { impactWidths } from "../../lib/proportion";
import type { Ranking } from "../../lib/schemas";
import { useLanguage } from "../../state/language";
import { deriveActivePlan } from "../../state/activePlan";
import { activeSwapsStore, updateActiveOverrides, useActiveProfile, useActiveSwaps } from "../../state/activeSlot";
import type { Profile } from "../../state/profile";
import { acceptSwap, restoreSwap, skipSwap, undoAccept } from "../../state/swaps";
import { decisionCardEnabled, decisionCardFacts } from "./decisionCard";

type RankedDish = Ranking["ranked"][number];

export function useDishRanking(profile: Profile, enabled = true) {
  return useQuery({
    queryKey: ["ranking", profile.province, profile.periodPrev, profile.periodNow, profile.favoriteRecipeIds, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postRanking(profile),
    placeholderData: (previous) => previous,
    enabled,
  });
}

const ICON = { up: IconArrowUp, down: IconArrowDown, flat: IconFlat } as const;
const BUTTON =
  "inline-flex min-h-12 w-full items-center justify-center rounded-[14px] px-3 text-center font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

function DishRow({ dish, tags }: { dish: RankedDish; tags: string[] }) {
  const t = useT();
  const lang = useLanguage();
  const dir = direction(dish.delta_rupiah);
  const Icon = ICON[dir];
  const dirWord = t(dir === "up" ? "home.up" : dir === "down" ? "home.down" : "home.flat");
  const name = dishName(dish, lang);
  return (
    <li>
      <Link
        to={`/app/hidangan/${dish.recipe_id}`}
        aria-label={t("home.open", { name })}
        className="grid min-h-16 grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3 rounded-[18px] bg-card p-2.5 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        data-testid={`dish-${dish.recipe_id}`}
      >
        <DishImage recipeId={dish.recipe_id} tags={tags} className="h-12 w-14 rounded-xl" />
        <span className="flex min-w-0 flex-col">
          <span className="text-[15px] font-bold">{name}</span>
          <span className="text-xs text-ink-muted">
            <MoneyText value={dish.cost_now} /> {t("home.perMeal")}
          </span>
        </span>
        <span
          className={`flex flex-col items-end text-[13px] font-bold ${dir === "up" ? "text-up" : dir === "down" ? "text-down" : "text-ink-soft"}`}
        >
          <span className="flex items-center gap-1">
            <Icon width={16} height={16} />
            <span>{dirWord}</span>
          </span>
          <MoneyText value={dish.delta_rupiah} mode="magnitude" />
          {dish.delta_bps ? <PercentText value={dish.delta_bps} mode="magnitude" className="font-normal" /> : null}
        </span>
      </Link>
    </li>
  );
}

/** One driver: name and amount, plus an optional bar (width is a layout ratio of the largest driver). */
function DriverRow({ name, impact, width }: { name: string; impact: Rupiah; width?: number }) {
  const dir = direction(impact);
  return (
    <li className="flex flex-col gap-1.5 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">{name}</span>
        <span className={`flex items-center gap-1 font-extrabold ${dir === "up" ? "text-up" : dir === "down" ? "text-down" : "text-ink-soft"}`}>
          <DeltaText value={impact} kind="rupiah" />
        </span>
      </div>
      {width !== undefined ? (
        <div aria-hidden="true" className={`h-2 rounded-full ${dir === "down" ? "bg-brand-soft" : "bg-[#F3D3CB]"}`}>
          <div
            className={`h-2 rounded-full ${dir === "down" ? "bg-brand" : "bg-tile-coral"}`}
            style={{ width: `${width}%` }}
          />
        </div>
      ) : null}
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
  const topWidths = impactWidths(topTwo.map((m) => m.impact));
  const allDrivers = sortedDrivers(drivers);
  const offset = market ? offsetDrivers(drivers, market.total_impact) : null;
  const impactDir = market ? direction(market.total_impact) : "flat";
  const ImpactIcon = ICON[impactDir];

  // The swap card shows the first swap change of the plan (same one as Rencana) in its current state.
  const change = plan.data?.data.plan.changes.find((c) => c.kind === "swap" && c.recipe_id && c.rule_id);
  const recipeId = change?.recipe_id ?? "";
  const ruleId = change?.rule_id ?? "";
  const swapState: "suggested" | "accepted" | "declined" = swaps.accepted.some((a) => a.recipeId === recipeId && a.ruleId === ruleId)
    ? "accepted"
    : swaps.skipped.some((a) => a.recipeId === recipeId && a.ruleId === ruleId)
      ? "declined"
      : "suggested";
  const afterView =
    plan.data && change && swapState === "suggested"
      ? deriveActivePlan(plan.data.data, [], {
          accepted: [...swaps.accepted, { recipeId, ruleId }],
          skipped: swaps.skipped.filter((s) => !(s.recipeId === recipeId && s.ruleId === ruleId)),
        })
      : null;
  const facts = plan.data && change ? decisionCardFacts(change, plan.data.data.period, afterView) : null;
  // Requirement 4.12: "Terima" needs every fact the Engine gives for this change.
  const canAccept = facts ? decisionCardEnabled(facts) : false;

  const suggestionDish = change?.recipe_id
    ? recipes.data?.data.recipes.find((r) => r.id === change.recipe_id)
    : undefined;
  // money-first R1.6: "Ayam Goreng Bumbu Kuning → Tempe Goreng Bumbu Kuning" (engine display names).
  const suggestionOriginal = suggestionDish ? nameOf(lang, suggestionDish) : "";
  const suggestionRenamed =
    change && suggestionDish
      ? dishName({ ...change, recipe_id: change.recipe_id ?? undefined, id: change.recipe_id ?? undefined, name_id: suggestionOriginal, name_en: suggestionOriginal }, lang)
      : "";
  const cooksThisWeek = planData
    ? groupSlotsByDay(planData.slots, profile.plan.slotsPerDay, 0).reduce((n, g) => n + g.slots.length, 0)
    : null;
  const refName = (id: string | null) => {
    if (!id) return "";
    const c = commodityList.find((x) => x.id === id);
    return nameOf(lang, c ?? { id });
  };
  const bar = plan.data && active ? envelopeBar(active.totalForDisplay, plan.data.data.plan.budget) : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight">{t("home.title")}</h1>
        <p className="text-sm text-ink-muted">
          {t("bulanini.period", {
            now: periodLabel(lang, profile.periodNow),
            prev: periodLabel(lang, profile.periodPrev),
          })}
        </p>
      </div>

      {market ? (
        <Card className="space-y-3" aria-labelledby="bulanini-impact-title" data-testid="bulanini-impact">
          <h2 id="bulanini-impact-title" className="text-[13px] font-bold text-ink-muted">
            {t(
              impactDir === "up"
                ? "bulanini.impactTitleUp"
                : impactDir === "down"
                  ? "bulanini.impactTitleDown"
                  : "bulanini.impactTitleFlat",
            )}
          </h2>
          <p
            className={`flex items-center gap-2 text-[34px] font-extrabold leading-none tracking-tight ${impactDir === "up" ? "text-up" : impactDir === "down" ? "text-down" : "text-ink-soft"}`}
            data-testid="bulan-rise"
          >
            <ImpactIcon width={28} height={28} aria-hidden="true" />
            <MoneyText value={market.total_impact} mode="magnitude" />
          </p>
          <p className="text-[13px] text-ink-muted">{t("bulanini.impactNote")}</p>

          <ul className="m-0 flex list-none flex-col gap-1 p-0" data-testid="bulanini-top-drivers">
            {topTwo.map((m, i) => (
              <DriverRow key={m.commodity_id} name={refName(m.commodity_id)} impact={m.impact} width={topWidths[i]} />
            ))}
          </ul>

          {offset ? (
            <p className="text-[13px] text-ink-muted" data-testid="bulanini-offset">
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
                  <ul className="m-0 list-none divide-y divide-line p-0">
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
        </Card>
      ) : null}

      {change && facts ? (
        <section
          className="overflow-hidden rounded-3xl bg-card shadow-[0_1px_2px_rgba(11,12,16,.04),0_6px_18px_rgba(11,12,16,.06)]"
          aria-labelledby="bulanini-suggest-title"
          data-testid="bulanini-suggestion"
        >
          <div className="relative">
            <DishImage recipeId={recipeId} tags={suggestionDish?.tags} className="block h-[140px] w-full" />
            {swapState === "suggested" ? (
              <span className="absolute left-3 top-3 rounded-full bg-card px-2.5 py-1 text-xs font-extrabold uppercase text-green-deep">
                {t("rencana.preview")}
              </span>
            ) : null}
          </div>
          <div className="flex flex-col gap-2.5 p-4">
            <h2 id="bulanini-suggest-title" className="text-[13px] font-normal text-ink-muted">
              {suggestionDish
                ? facts.mealCount !== null
                  ? t("bulanini.swapDish", { dish: nameOf(lang, suggestionDish), n: String(facts.mealCount) })
                  : t("bulanini.suggestFrom", { name: nameOf(lang, suggestionDish) })
                : t("bulanini.suggestTitle")}
            </h2>
            {suggestionRenamed && suggestionRenamed !== suggestionOriginal ? (
              <p className="text-sm font-bold" data-testid="bulanini-dish-rename">
                {suggestionOriginal} {"\u2192"} {suggestionRenamed}
              </p>
            ) : null}
            {change.from_commodity && change.to_commodity ? (
              <div className="grid grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)] items-center gap-2">
                <span className="rounded-[14px] bg-page p-2.5 text-center font-bold">{refName(change.from_commodity)}</span>
                <span aria-hidden="true" className="text-center font-extrabold text-brand">
                  {"\u2192"}
                </span>
                <span className="rounded-[14px] bg-brand-soft p-2.5 text-center font-extrabold text-green-deep">
                  {refName(change.to_commodity)}
                </span>
              </div>
            ) : (
              <p className="font-bold">{lang === "en" ? change.description_en : change.description_id}</p>
            )}
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-brand px-3.5 py-3 text-brand-ink">
              <span className="text-[13px] font-semibold">{t("bulanini.potential")}</span>
              <span className="text-[22px] font-extrabold" data-testid="bulanini-potential">
                <MoneyText value={change.savings} mode="magnitude" />
              </span>
            </div>
            <p className="text-xs text-ink-muted">{t("rencana.checkFit")}</p>

            {swapState === "suggested" ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!canAccept}
                  onClick={() => acceptSwap(recipeId, ruleId, activeSwapsStore())}
                  className={`${BUTTON} bg-brand text-brand-ink disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-muted`}
                >
                  {t("bulanini.accept")}
                </button>
                <button
                  type="button"
                  onClick={() => skipSwap(recipeId, ruleId, profile.periodNow, activeSwapsStore())}
                  className={`${BUTTON} border border-line bg-card`}
                >
                  {t("bulanini.keep", { item: refName(change.from_commodity).toLowerCase() })}
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <p role="status" className="text-sm font-semibold">
                  {swapState === "accepted" ? t("rencana.accepted") : t("rencana.declined")}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    swapState === "accepted"
                      ? activeSwapsStore().update((s) => undoAccept(s, recipeId, ruleId))
                      : restoreSwap(recipeId, ruleId, activeSwapsStore())
                  }
                  className={`${BUTTON} border border-line bg-card`}
                >
                  {t("rencana.undo")}
                </button>
              </div>
            )}
            <Link
              to="/app/rencana"
              className="flex min-h-11 items-center justify-center rounded-xl text-sm font-semibold text-brand underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {t("bulanini.view")}
            </Link>
          </div>
        </section>
      ) : null}

      {active && plan.data && bar ? (
        <Card tone="dark" className="flex flex-col gap-2" data-testid="bulan-estimate">
          <span className="text-xs font-bold uppercase opacity-85">{t("rencana.total")}</span>
          <span className="text-[26px] font-extrabold" data-testid="bulan-estimate-total">
            <MoneyText value={active.totalForDisplay} />
          </span>
          <div
            role="progressbar"
            aria-label={t("rencana.progress")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={bar.fill}
            className="relative h-2.5 rounded-full bg-[#3A3F4B]"
          >
            <div
              className="h-2.5 rounded-l-full bg-save-on-dark"
              style={{ width: `${bar.over ? bar.marker : bar.fill}%` }}
            />
            {bar.over ? (
              <div
                className="absolute top-0 h-2.5 rounded-r-full bg-up-on-dark"
                style={{ left: `${bar.marker}%`, width: `${bar.fill - bar.marker}%` }}
              />
            ) : null}
          </div>
          <span className="text-[13px]">
            {t("rencana.limit")}: <MoneyText value={plan.data.data.plan.budget} />
          </span>
          {bar.over ? (
            <span className="text-[13px] font-bold">
              {t("rencana.overBudget")} <MoneyText value={active.overBudgetBy} />
            </span>
          ) : (
            <span className="text-[13px]">
              {t("rencana.balance")}: <MoneyText value={active.balance} />
            </span>
          )}
          <span className="text-xs opacity-80">{t("rencana.monthlyNote")}</span>
        </Card>
      ) : null}

      <SectionTitle action={<EngineLabel />}>{t("bulanini.perDish")}</SectionTitle>
      {ranking.isPending ? <Skeleton lines={5} /> : null}
      {ranking.isError ? <ErrorState error={ranking.error} onRetry={() => ranking.refetch()} /> : null}
      {data && data.ranked.length === 0 && data.unpriced.length === 0 ? <EmptyState>{t("home.empty")}</EmptyState> : null}
      {data ? (
        <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t("home.title")}>
          {data.ranked.map((dish) => (
            <DishRow key={dish.recipe_id} dish={dish} tags={tagsOf(dish.recipe_id)} />
          ))}
        </ol>
      ) : null}

      {data && data.unpriced.length > 0 ? (
        <Card title={t("home.unpricedTitle")} headingLevel={2}>
          <ul className="m-0 flex list-none flex-col gap-3 p-0" data-testid="unpriced">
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

      {cooksThisWeek !== null ? (
        <Link
          to="/app/dapur?tab=jadwal"
          className="flex min-h-11 items-center gap-3 rounded-[18px] bg-card p-3 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <p className="text-xl font-extrabold" data-testid="bulan-cooks">
            {cooksThisWeek}
            {"\u00D7"}
          </p>
          <p className="text-sm text-ink-soft">{t("bulan.cooks")}</p>
        </Link>
      ) : null}

      {data ? <SourceScope scope={data.province} period={data.period} /> : null}
      <p className="text-xs text-ink-muted" data-testid="bulanini-source">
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
