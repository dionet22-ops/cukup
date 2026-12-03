/**
 * "Minggu ini": the week's menu (by day, POST /plan) and the shopping view. The shopping view is
 * always the Needs_List of the Saved_Schedule (superapp-v1 Requirement 13.6): the same query and
 * the same empty state as `/app/daftar`. Without a Saved_Schedule both show "Atur jadwal di Dapur".
 */

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";

import { Card, EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { SourceScope } from "../../components/SourceScope";
import { nameOf, useT } from "../../i18n";
import { getRecipes, planBody, postPlan } from "../../lib/api";
import { buildMonthDays, formatDayTitle, formatMealLabel, isChanged } from "../../lib/minggu";
import { acceptedActionIds } from "../../lib/plan";
import { useLanguage } from "../../state/language";
import { useActiveProfile, useActiveSchedule, useActiveSwaps } from "../../state/activeSlot";
import type { Profile } from "../../state/profile";
import { NeedsListBody } from "./Daftar";

type View = "menu" | "shop";

export function Minggu({ initialView = "menu" }: { initialView?: View } = {}) {
  const profile = useActiveProfile();
  if (!profile) return null;
  return <MingguFor profile={profile} initialView={initialView} />;
}

function MingguFor({ profile, initialView }: { profile: Profile; initialView: View }) {
  const t = useT();
  const lang = useLanguage();
  const swaps = useActiveSwaps();
  const accepted = acceptedActionIds(swaps);
  // Requirement 13.6: with a Saved_Schedule the shopping view is the Needs_List itself (same query as /app/daftar).
  const hasSaved = useActiveSchedule().saved.length > 0;
  const [view, setView] = useState<View>(initialView);

  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  const plan = useQuery({
    queryKey: ["plan", planBody(profile)],
    queryFn: () => postPlan(profile),
    placeholderData: (previous) => previous,
  });

  const recipeName = (id: string) => {
    const r = recipes.data?.data.recipes.find((x) => x.id === id);
    return nameOf(lang, r ?? { id });
  };

  const monthDays = plan.data
    ? buildMonthDays(
        plan.data.data.period,
        plan.data.data.plan.slots,
        profile.plan.slotsPerDay,
        plan.data.data.plan.changes,
        new Set(accepted),
      )
    : [];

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
        <div className="space-y-3" data-testid="minggu-needs">
          {hasSaved ? (
            <Link
              to="/app/daftar"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line bg-card px-4 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              data-testid="minggu-open-daftar"
            >
              {t("minggu.openDaftar")}
            </Link>
          ) : null}
          <NeedsListBody profile={profile} />
        </div>
      )}
    </div>
  );
}
