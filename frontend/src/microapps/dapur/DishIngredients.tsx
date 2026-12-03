/**
 * Dish detail: portions control, Engine total and the ingredient list
 * (superapp-v1 task 3.1, Requirements 11.1, 11.2, 11.3, 11.5, 11.6; buku-resep R4).
 *
 * Every figure is an Engine integer from `/schedule/cost` (one slot, the chosen portions). A
 * portions change is a new Engine request: the screen never scales a number. An ingredient without a
 * price shows "harga belum ada" and the total shows "Estimasi belum lengkap", never zero.
 * `?portions=` and `?slot=` are read from the URL; the slot only labels the meal. The request uses a
 * fixed pseudo-slot (the cost does not depend on the date), so demo mode can answer it from the bundle.
 *
 * buku-resep 4.1: split into `useDishLines` (the one query), `DishCostCard` and `DishLines`, so the
 * recipe detail can place the cost card above its tabs and the rows inside the Bahan tab.
 * `DishIngredients` keeps the composed layout.
 */

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router";

import { DishImage } from "../../components/DishImage";
import { ErrorState, Skeleton } from "../../components/layout";
import { MoneyText } from "../../components/money";
import { Badge } from "../../components/SourceBadge";
import { type MessageKey, periodLabel, useT } from "../../i18n";
import { postScheduleCost } from "../../lib/api";
import { groupDigits } from "../../lib/format";
import type { ScheduleCostResult } from "../../lib/schemas";
import { activeOwnedStore, useActiveOwned } from "../../state/activeSlot";
import { useLanguage } from "../../state/language";
import { isOwned, setOwned } from "../../state/owned";
import type { Profile } from "../../state/profile";
import { MAX_PORTIONS, MIN_PORTIONS } from "../../state/schedule";
import { PortionsControl } from "./SlotCard";

/** Date and meal of the detail request. Cost does not depend on them; the demo bundle holds this key. */
export const DETAIL_SLOT_DATE = "2026-11-02";
export const DETAIL_SLOT_MEAL = "siang";

const MEAL_OF = /^\d{4}-\d{2}-\d{2}:(pagi|siang|malam)$/;

/** `?portions=` as a whole number in range, else 1. */
export function portionsFromParam(raw: string | null): number {
  if (raw === null || !/^\d{1,3}$/.test(raw)) return MIN_PORTIONS;
  const n = Number(raw);
  return n >= MIN_PORTIONS && n <= MAX_PORTIONS ? n : MIN_PORTIONS;
}

/** The detail's one Engine request, plus the URL-held portions. */
export function useDishLines(profile: Profile, recipeId: string) {
  const [params, setParams] = useSearchParams();
  const portions = portionsFromParam(params.get("portions"));
  const slotMeal = MEAL_OF.exec(params.get("slot") ?? "")?.[1];

  const cost = useQuery({
    queryKey: [
      "dishLines",
      recipeId,
      portions,
      profile.province,
      profile.periodNow,
      profile.adults,
      profile.children,
      profile.childFactorPermille,
      profile.overrides,
    ],
    queryFn: () =>
      postScheduleCost(profile, [
        { date: DETAIL_SLOT_DATE, meal: DETAIL_SLOT_MEAL, recipeId, portions },
      ]),
    placeholderData: (previous) => previous,
  });

  const setPortions = (next: number) => {
    const copy = new URLSearchParams(params);
    copy.set("portions", String(next));
    setParams(copy, { replace: true });
  };

  return { cost, portions, setPortions, slotMeal };
}

export type DishLinesState = ReturnType<typeof useDishLines>;
type CostSlot = ScheduleCostResult["slots"][number];

/** Engine total for the chosen portions: the amount, or "Estimasi belum lengkap" (never zero). */
export function DishTotal({ slot, className = "" }: { slot: CostSlot; className?: string }) {
  const t = useT();
  return slot.complete ? (
    <MoneyText value={slot.cost} className={className} />
  ) : (
    <span className="font-semibold">{t("beranda.today.incomplete")}</span>
  );
}

/** Cost card of the recipe detail (design ResepDetail): Engine cost, optional change, portions. */
export function DishCostCard({
  profile,
  dishName,
  state,
  change,
}: {
  profile: Profile;
  dishName: string;
  state: DishLinesState;
  /** Engine change vs last month, shown under the amount (rendered by the caller). */
  change?: ReactNode;
}) {
  const t = useT();
  const { cost, portions, setPortions } = state;
  const slot = cost.data?.data.slots[0];
  return (
    <section
      aria-label={t("detail.cost.label")}
      className="grid grid-cols-1 items-center gap-3 rounded-[20px] bg-card p-4 min-[360px]:grid-cols-2"
    >
      <div className="flex min-w-0 flex-col gap-1" data-testid="detail-total">
        <span className="text-xs font-semibold text-ink-muted">{t("detail.cost.label")}</span>
        {cost.isPending ? <Skeleton lines={1} /> : null}
        {cost.isError && !slot ? <ErrorState error={cost.error} onRetry={() => void cost.refetch()} /> : null}
        {slot ? <DishTotal slot={slot} className="text-[26px] font-extrabold tracking-tight text-brand" /> : null}
        {change}
      </div>
      <div className="flex flex-col items-stretch gap-1.5">
        <PortionsControl value={portions} dishName={dishName} onChange={setPortions} />
        <span className="text-center text-xs text-ink-muted">
          {t("detail.portionsNote", { adults: String(profile.adults), children: String(profile.children) })}
        </span>
      </div>
    </section>
  );
}

/** Ingredient rows: name, family quantity, badge, Engine line cost and the "Ada" mark. */
export function DishLines({
  recipeId,
  state,
  commodityName,
}: {
  recipeId: string;
  state: DishLinesState;
  commodityName: (id: string) => string;
}) {
  const t = useT();
  const lang = useLanguage();
  const owned = useActiveOwned();
  const result = state.cost.data?.data;
  const slot = result?.slots[0];
  if (!slot || !result) return null;
  const period = periodLabel(lang, result.period);
  return (
    <ul className="divide-y divide-line" data-testid="ingredient-lines">
      {slot.lines.map((line) => (
        <li key={line.commodity_id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2.5 py-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-[15px] font-bold">{commodityName(line.commodity_id)}</p>
            <p className="flex flex-wrap items-center gap-1 text-xs text-ink-muted">
              <span>
                {groupDigits(line.qty_family_base)} {line.unit}
              </span>
              {line.badge ? <Badge source={line.badge} stale={line.is_stale} /> : null}
            </p>
            {line.cost !== null ? (
              <p className="text-xs text-ink-muted">{t("detail.ingredients.updated", { period })}</p>
            ) : null}
          </div>
          {line.cost !== null ? (
            <MoneyText value={line.cost} className="text-sm font-bold" />
          ) : (
            <span className="text-sm font-semibold text-ink-soft">{t("detail.ingredients.noPrice")}</span>
          )}
          <label className="flex min-h-11 min-w-11 cursor-pointer items-center gap-1.5 text-xs text-ink-soft">
            <input
              type="checkbox"
              className="h-5 w-5 shrink-0 accent-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              checked={isOwned(owned, recipeId, line.commodity_id)}
              aria-label={t("detail.owned.aria", { name: commodityName(line.commodity_id) })}
              onChange={(e) =>
                activeOwnedStore().update((marks) => setOwned(marks, recipeId, line.commodity_id, e.target.checked))
              }
            />
            <span aria-hidden="true">{t("detail.owned.label")}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

export function DishIngredients({
  profile,
  recipeId,
  dishName,
  tags,
  commodityName,
}: {
  profile: Profile;
  recipeId: string;
  dishName: string;
  tags?: string[];
  commodityName: (id: string) => string;
}) {
  const t = useT();
  const state = useDishLines(profile, recipeId);
  const { cost, portions, setPortions, slotMeal } = state;
  const slot = cost.data?.data.slots[0];

  return (
    <section aria-label={t("detail.ingredients.title")} className="space-y-3 rounded-[20px] bg-card p-4">
      <div className="flex items-center gap-3">
        <DishImage recipeId={recipeId} alt={dishName} tags={tags} className="h-20 w-20 shrink-0 rounded-xl" />
        <div className="min-w-0 space-y-1">
          <h2 className="text-lg font-semibold">{t("detail.ingredients.title")}</h2>
          {slotMeal ? <p className="text-sm text-ink-soft">{t(`dapur.meal.${slotMeal}` as MessageKey)}</p> : null}
        </div>
      </div>

      <PortionsControl value={portions} dishName={dishName} onChange={setPortions} />

      {cost.isPending ? <Skeleton lines={3} /> : null}
      {cost.isError && !slot ? <ErrorState error={cost.error} onRetry={() => cost.refetch()} /> : null}

      {slot ? (
        <>
          <p className="flex flex-wrap items-baseline gap-2" data-testid="detail-total">
            <span className="text-sm">{t("detail.ingredients.total", { n: String(portions) })}</span>
            <DishTotal slot={slot} className="text-xl font-bold" />
          </p>
          <DishLines recipeId={recipeId} state={state} commodityName={commodityName} />
        </>
      ) : null}
    </section>
  );
}
