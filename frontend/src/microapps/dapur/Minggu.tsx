/**
 * "Minggu ini": the week's menu (by day) and shopping list (bento-ui task 7.6, Requirement 10).
 * Slots come from POST /plan, lines and total from POST /plan/shopping-list. Accepted swaps are
 * part of the shopping-list query key so Terima/Batalkan refetches (Requirement 10.4).
 */

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Card, EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { EngineLabel, MoneyText } from "../../components/money";
import { Badge } from "../../components/SourceBadge";
import { SourceScope } from "../../components/SourceScope";
import { nameOf, useT } from "../../i18n";
import { getCommodities, getRecipes, planBody, postPlan, postShoppingList } from "../../lib/api";
import { groupDigits } from "../../lib/format";
import { buildMonthDays, formatDayTitle, formatMealLabel, isChanged } from "../../lib/minggu";
import { acceptedActionIds, groupSlotsByDay } from "../../lib/plan";
import { shoppingNote } from "../../lib/shoppingNote";
import { deriveActivePlan } from "../../state/activePlan";
import { useLanguage } from "../../state/language";
import { useActiveProfile, useActiveSwaps } from "../../state/activeSlot";
import type { Profile } from "../../state/profile";

type View = "menu" | "shop";

const WEEKS = [0, 1, 2, 3] as const;

export function Minggu() {
  const profile = useActiveProfile();
  if (!profile) return null;
  return <MingguFor profile={profile} />;
}

function MingguFor({ profile }: { profile: Profile }) {
  const t = useT();
  const lang = useLanguage();
  const swaps = useActiveSwaps();
  const accepted = acceptedActionIds(swaps);
  const [view, setView] = useState<View>("menu");
  const [week, setWeek] = useState(0);

  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  const commodities = useQuery({ queryKey: ["commodities"], queryFn: getCommodities });
  const plan = useQuery({
    queryKey: ["plan", planBody(profile)],
    queryFn: () => postPlan(profile),
    placeholderData: (previous) => previous,
  });
  const shopping = useQuery({
    queryKey: ["shopping", planBody(profile), week, accepted],
    queryFn: () => postShoppingList(profile, week, accepted),
    enabled: view === "shop",
    placeholderData: (previous) => previous,
  });

  const recipeName = (id: string) => {
    const r = recipes.data?.data.recipes.find((x) => x.id === id);
    return nameOf(lang, r ?? { id });
  };
  const commodityOf = (id: string) => commodities.data?.data.commodities.find((x) => x.id === id);

  const monthDays = plan.data
    ? buildMonthDays(
        plan.data.data.period,
        plan.data.data.plan.slots,
        profile.plan.slotsPerDay,
        plan.data.data.plan.changes,
        new Set(accepted),
      )
    : [];
  const days = plan.data ? groupSlotsByDay(plan.data.data.plan.slots, profile.plan.slotsPerDay, week) : [];
  const active = plan.data ? deriveActivePlan(plan.data.data, shopping.data ? [shopping.data.data] : [], swaps) : null;
  const list = (active?.shoppingByWeek.get(week) ?? shopping.data?.data)?.shopping_list;
  const note = list
    ? shoppingNote(
        list.total,
        days.flatMap((d) => d.slots.map((s) => s.cost)),
        list.lines.length,
      )
    : null;

  const segment = (active: boolean) =>
    `min-h-11 flex-1 rounded-xl px-3 font-medium ${active ? "bg-brand text-brand-ink" : "border border-line bg-card"}`;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("minggu.title")}</h1>
      {plan.data ? <SourceScope scope={plan.data.data.province} period={plan.data.data.period} /> : null}

      <div role="group" aria-label={t("minggu.view")} className="flex gap-2">
        {(["menu", "shop"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
            className={segment(view === v)}
            data-testid={`minggu-view-${v}`}
          >
            {t(v === "menu" ? "minggu.menu" : "minggu.shop")}
          </button>
        ))}
      </div>

      {view === "shop" ? (
        <div role="group" aria-label={t("minggu.weekPicker")} className="flex gap-2">
          {WEEKS.map((w) => (
            <button
              key={w}
              type="button"
              aria-pressed={week === w}
              onClick={() => setWeek(w)}
              className={segment(week === w)}
              data-testid={`minggu-week-${w + 1}`}
            >
              {t("minggu.week", { n: String(w + 1) })}
            </button>
          ))}
        </div>
      ) : null}

      {view === "menu" ? (
        <div className="space-y-3" data-testid="minggu-menu">
          {plan.isPending ? <Skeleton lines={4} /> : null}
          {plan.isError && !plan.data ? <ErrorState error={plan.error} onRetry={() => plan.refetch()} /> : null}
          {plan.data && monthDays.length === 0 ? <EmptyState>{t("minggu.empty")}</EmptyState> : null}
          {monthDays.map((d) => (
            <Card key={d.date} title={formatDayTitle(d.date, lang)} headingLevel={3}>
              {d.meals.length === 0 ? (
                <p className="text-sm text-ink-soft">{t("minggu.noMeal")}</p>
              ) : (
                <ul className="space-y-2">
                  {d.meals.map((m) => (
                    <li key={m.slotIndex} className="flex min-h-11 items-center justify-between gap-3">
                      <span>
                        <span className="block text-sm text-ink-soft">{formatMealLabel(d.date, m.mealTime, lang)}</span>
                        <span className="font-medium">{recipeName(m.activeRecipeId)}</span>
                        {isChanged(m.activeRecipeId, m.baselineRecipeId) ? (
                          <span className="ml-2 rounded-full border border-line px-2 text-xs" data-testid="minggu-changed">
                            {t("minggu.changed")}
                          </span>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
      ) : (
        <Card title={t("minggu.shop")} headingLevel={2} action={<EngineLabel />}>
          <div data-testid="minggu-shop">
            {shopping.isPending ? <Skeleton lines={5} /> : null}
            {shopping.isError && !shopping.data ? (
              <ErrorState error={shopping.error} onRetry={() => shopping.refetch()} />
            ) : null}
            {list && list.lines.length === 0 ? <EmptyState>{t("minggu.empty")}</EmptyState> : null}
            {list && list.lines.length > 0 ? (
              <>
                <ul className="space-y-2">
                  {list.lines.map((line) => {
                    const c = commodityOf(line.commodity_id);
                    return (
                      <li
                        key={line.commodity_id}
                        className="flex min-h-11 items-center justify-between gap-3"
                        data-testid={`shop-${line.commodity_id}`}
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="font-medium">{nameOf(lang, c ?? { id: line.commodity_id })}</span>
                          <span className="text-sm text-ink-soft">
                            {groupDigits(line.qty_family_base)} {c?.base_unit ?? ""} · {t("minggu.familyQty")}
                          </span>
                          <Badge source={line.badge} stale={line.is_stale} />
                        </span>
                        <MoneyText value={line.cost} />
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 flex items-center justify-between border-t border-line pt-3 font-semibold">
                  <span>{t("minggu.total")}</span>
                  <MoneyText value={list.total} />
                </p>
                {note ? (
                  <p className="mt-2 text-sm text-ink-soft" data-testid="minggu-note">
                    {t(note.reason === "rounding" ? "minggu.noteRounding" : "minggu.noteScope")}{" "}
                    {t("minggu.noteDiff")}: <MoneyText value={note.difference} />
                  </p>
                ) : null}
              </>
            ) : null}
          </div>
        </Card>
      )}
    </div>
  );
}
