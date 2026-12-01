/**
 * Dish detail: image, portions control, Engine total and the ingredient list
 * (superapp-v1 task 3.1, Requirements 11.1, 11.2, 11.3, 11.5, 11.6).
 *
 * Every figure is an Engine integer from `/schedule/cost` (one slot, the chosen portions). A
 * portions change is a new Engine request: the screen never scales a number. An ingredient without a
 * price shows "harga belum ada" and the total shows "Estimasi belum lengkap", never zero.
 * `?portions=` and `?slot=` are read from the URL; the slot only labels the meal. The request uses a
 * fixed pseudo-slot (the cost does not depend on the date), so demo mode can answer it from the bundle.
 */

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";

import { DishImage } from "../../components/DishImage";
import { ErrorState, Skeleton } from "../../components/layout";
import { MoneyText } from "../../components/money";
import { Badge } from "../../components/SourceBadge";
import { type MessageKey, periodLabel, useT } from "../../i18n";
import { postScheduleCost } from "../../lib/api";
import { groupDigits } from "../../lib/format";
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
  const lang = useLanguage();
  const owned = useActiveOwned();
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

  const result = cost.data?.data;
  const slot = result?.slots[0];
  const period = result ? periodLabel(lang, result.period) : "";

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

      {slot && result ? (
        <>
          <p className="flex flex-wrap items-baseline gap-2" data-testid="detail-total">
            <span className="text-sm">{t("detail.ingredients.total", { n: String(portions) })}</span>
            {slot.complete ? (
              <MoneyText value={slot.cost} className="text-xl font-bold" />
            ) : (
              <span className="font-semibold">{t("beranda.today.incomplete")}</span>
            )}
          </p>
          <ul className="divide-y divide-line" data-testid="ingredient-lines">
            {slot.lines.map((line) => (
              <li key={line.commodity_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0 space-y-1">
                  <p className="font-medium">{commodityName(line.commodity_id)}</p>
                  <p className="text-sm text-ink-soft">
                    {groupDigits(line.qty_family_base)} {line.unit}
                  </p>
                  {line.badge ? <Badge source={line.badge} stale={line.is_stale} /> : null}
                  {line.cost !== null ? (
                    <p className="text-xs text-ink-soft">{t("detail.ingredients.updated", { period })}</p>
                  ) : null}
                </div>
                {line.cost !== null ? (
                  <MoneyText value={line.cost} className="shrink-0 font-semibold" />
                ) : (
                  <span className="shrink-0 text-sm font-semibold text-ink-soft">{t("detail.ingredients.noPrice")}</span>
                )}
                <label className="flex min-h-11 min-w-11 basis-full cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-6 w-6 shrink-0 accent-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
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
        </>
      ) : null}
    </section>
  );
}
