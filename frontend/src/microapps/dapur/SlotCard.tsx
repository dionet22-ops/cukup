/**
 * Meal slot card (superapp-v1 task 2.8, Requirements 8.1-8.5, 9.1, 9.2).
 *
 * Shows one (date, meal) slot: dish name, portions, the Engine estimate per cook, "Lihat bahan"
 * and "Ganti menu". An empty slot shows "Pilih menu". A slot whose price is missing shows
 * "Estimasi belum lengkap" and never a zero. The card never computes money: `cost` is the Engine
 * result for this slot and is only formatted here.
 */

import { Link } from "react-router";

import { DishImage } from "../../components/DishImage";
import { MoneyText } from "../../components/money";
import { type MessageKey, useT } from "../../i18n";
import type { ScheduleCostResult } from "../../lib/schemas";
import { useActiveProfile } from "../../state/activeSlot";
import { MAX_PORTIONS, MIN_PORTIONS, type Meal, type ScheduleSlot } from "../../state/schedule";

export interface SlotCardProps {
  date: string;
  meal: Meal;
  slot: ScheduleSlot | undefined;
  /** Engine cost of this slot from `/schedule/cost`, when loaded. */
  cost: ScheduleCostResult["slots"][number] | undefined;
  /** True while the Engine request that would give `cost` is running. */
  costPending?: boolean;
  dishName: string | undefined;
  /** Opens the dish picker for this slot. */
  onPick: () => void;
  onPortions: (portions: number) => void;
}

const BUTTON_PLAIN =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-edge px-4 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const BUTTON =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-brand px-4 font-semibold text-brand-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

/** Portions stepper, bounds 1..20, 44 px targets. */
export function PortionsControl({
  value,
  dishName,
  onChange,
}: {
  value: number;
  dishName: string;
  onChange: (next: number) => void;
}) {
  const t = useT();
  return (
    <div role="group" aria-label={t("dapur.portions.group", { dish: dishName })} className="flex items-center gap-2">
      <button
        type="button"
        className={BUTTON_PLAIN}
        aria-label={t("dapur.portions.less")}
        disabled={value <= MIN_PORTIONS}
        onClick={() => onChange(value - 1)}
      >
        <span aria-hidden="true">{"\u2212"}</span>
      </button>
      <span className="min-w-16 text-center font-semibold" data-testid="portions-value" aria-live="polite">
        {t("dapur.portions.value", { n: String(value) })}
      </span>
      <button
        type="button"
        className={BUTTON_PLAIN}
        aria-label={t("dapur.portions.more")}
        disabled={value >= MAX_PORTIONS}
        onClick={() => onChange(value + 1)}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}

export function SlotCard({ date, meal, slot, cost, costPending = false, dishName, onPick, onPortions }: SlotCardProps) {
  const t = useT();
  const profile = useActiveProfile();
  const mealLabel = t(`dapur.meal.${meal}` as MessageKey);
  const name = slot ? (dishName ?? slot.recipeId) : "";

  return (
    <li className="space-y-2 rounded-2xl border border-line bg-card p-3" data-testid={`slot-${date}-${meal}`}>
      <p className="text-sm font-semibold text-ink-soft">{mealLabel}</p>
      {slot ? (
        <>
          <div className="flex items-center gap-3">
            <DishImage recipeId={slot.recipeId} className="h-16 w-16 shrink-0 rounded-xl" />
            <div className="min-w-0 space-y-0.5">
              <p className="text-base font-semibold">{name}</p>
              {profile ? (
                <p className="text-xs text-ink-soft" data-testid="slot-family">
                  {t("dapur.slot.portions", {
                    n: String(slot.portions),
                    adults: String(profile.adults),
                    children: String(profile.children),
                  })}
                </p>
              ) : null}
              {cost ? (
                cost.complete ? (
                  <p className="text-sm">
                    {t("dapur.slot.estimate")}: <MoneyText value={cost.cost} />
                  </p>
                ) : (
                  <p className="text-sm font-semibold text-ink-soft">{t("dapur.numbers.incomplete")}</p>
                )
              ) : costPending ? (
                <p className="text-sm text-ink-soft">{t("dapur.slot.calculating")}</p>
              ) : null}
            </div>
          </div>
          <PortionsControl value={slot.portions} dishName={name} onChange={onPortions} />
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/app/hidangan/${encodeURIComponent(slot.recipeId)}?portions=${slot.portions}&slot=${date}:${meal}`}
              aria-label={t("dapur.slot.viewFor", { dish: name })}
              className={BUTTON_PLAIN}
            >
              {t("dapur.slot.view")}
            </Link>
            <button
              type="button"
              className={BUTTON_PLAIN}
              aria-label={t("dapur.slot.changeFor", { meal: mealLabel, dish: name })}
              onClick={onPick}
            >
              {t("dapur.slot.change")}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-base text-ink-soft">{t("dapur.slot.empty")}</p>
          <button type="button" className={BUTTON} aria-label={t("dapur.slot.pickFor", { meal: mealLabel })} onClick={onPick}>
            {t("dapur.slot.pick")}
          </button>
        </>
      )}
    </li>
  );
}
