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
  compact = false,
}: {
  value: number;
  dishName: string;
  onChange: (next: number) => void;
  /** Joined "− 1× +" control for slot cards; the full "n× porsi keluarga" text stays for screen readers. */
  compact?: boolean;
}) {
  const t = useT();
  if (compact) {
    const step =
      "flex min-h-11 min-w-11 items-center justify-center text-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] disabled:text-edge";
    return (
      <div
        role="group"
        aria-label={t("dapur.portions.group", { dish: dishName })}
        className="flex items-center rounded-xl border border-edge bg-card"
      >
        <button type="button" className={step} aria-label={t("dapur.portions.less")} disabled={value <= MIN_PORTIONS} onClick={() => onChange(value - 1)}>
          <span aria-hidden="true">{"\u2212"}</span>
        </button>
        <span className="min-w-7 text-center text-[13px] font-bold" data-testid="portions-value" aria-live="polite">
          <span aria-hidden="true">{value}×</span>
          <span className="sr-only">{t("dapur.portions.value", { n: String(value) })}</span>
        </span>
        <button type="button" className={step} aria-label={t("dapur.portions.more")} disabled={value >= MAX_PORTIONS} onClick={() => onChange(value + 1)}>
          <span aria-hidden="true">+</span>
        </button>
      </div>
    );
  }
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

  // Empty slot: a dashed card that opens the Resep tab in pick mode for this slot (buku-resep batch B).
  if (!slot) {
    return (
      <li
        className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-3 rounded-[20px] border-2 border-dashed border-edge p-3.5"
        data-testid={`slot-${date}-${meal}`}
      >
        <span
          aria-hidden="true"
          className="flex h-16 w-16 items-center justify-center rounded-[14px] bg-sage-soft text-green-deep"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-xs font-bold uppercase text-ink-muted">{mealLabel}</span>
          <Link
            to={`/app/dapur?tab=resep&pick=${date}:${meal}`}
            aria-label={t("dapur.slot.pickRecipeFor", { meal: mealLabel })}
            className={`${BUTTON} self-start`}
          >
            {t("dapur.slot.pickRecipe")}
          </Link>
        </div>
      </li>
    );
  }

  return (
    <li
      className="flex flex-col gap-2.5 rounded-[20px] bg-card p-3 shadow-[0_1px_2px_rgba(11,12,16,.04),0_6px_18px_rgba(11,12,16,.06)]"
      data-testid={`slot-${date}-${meal}`}
    >
      <div className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-3">
        <DishImage recipeId={slot.recipeId} className="h-[72px] w-[88px] shrink-0 rounded-[14px]" />
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-bold uppercase text-ink-muted">{mealLabel}</p>
          <p className="text-base font-extrabold">{name}</p>
          {profile ? (
            <p className="text-xs text-ink-muted" data-testid="slot-family">
              {t("dapur.slot.portions", {
                n: String(slot.portions),
                adults: String(profile.adults),
                children: String(profile.children),
              })}
            </p>
          ) : null}
          {cost ? (
            cost.complete ? (
              <p className="text-[13px] font-bold text-brand">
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
      <div className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
        <PortionsControl compact value={slot.portions} dishName={name} onChange={onPortions} />
        <Link
          to={`/app/hidangan/${encodeURIComponent(slot.recipeId)}?portions=${slot.portions}&slot=${date}:${meal}`}
          aria-label={t("dapur.slot.viewFor", { dish: name })}
          className={`${BUTTON_PLAIN} px-2 text-[13px] font-bold`}
        >
          {t("dapur.slot.view")}
        </Link>
        <button
          type="button"
          className={`${BUTTON_PLAIN} px-2 text-[13px] font-bold`}
          aria-label={t("dapur.slot.changeFor", { meal: mealLabel, dish: name })}
          onClick={onPick}
        >
          {t("dapur.slot.change")}
        </button>
      </div>
    </li>
  );
}
