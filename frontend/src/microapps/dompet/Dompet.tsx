/**
 * "Uang" (Dompet): free money left, the envelope card and what Dapur's smart swaps saved this month
 * (bento-ui task 7.9, Requirement 14; restyled for buku-resep batch B). The swap hero is the
 * engine's `total_savings`; the breakdown lists each change's engine `savings`. No arithmetic here.
 */

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { Island } from "../../components/bento/Island";
import { CookingBudgetCard, HouseholdCard } from "../../components/MetricCards";
import { AuditFooter, ErrorState, Skeleton } from "../../components/layout";
import { MoneyText } from "../../components/money";
import { SourceScope } from "../../components/SourceScope";
import { Card } from "../../components/ui";
import { nameOf, periodLabel, useT } from "../../i18n";
import { getCommodities, getRecipes, postPlan } from "../../lib/api";
import { acceptedSwapsByDish, deriveActivePlan } from "../../state/activePlan";
import { useLanguage } from "../../state/language";
import { useActiveProfile, useActiveSwaps } from "../../state/activeSlot";
import type { Profile } from "../../state/profile";

export function Dompet() {
  const profile = useActiveProfile();
  if (!profile) return null;
  return <DompetFor profile={profile} />;
}

/** Card with a 44 px icon tile on the left, for the two short status cards. */
function IconCard({ icon, tone, children }: { icon: ReactNode; tone: string; children: ReactNode }) {
  return (
    <Card className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-3">
      <span aria-hidden="true" className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}>
        {icon}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">{children}</div>
    </Card>
  );
}

const SWAP_ICON = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M7 7h11l-3-3M17 17H6l3 3" />
  </svg>
);
const CLOCK_ICON = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 2" />
  </svg>
);

function DompetFor({ profile }: { profile: Profile }) {
  const t = useT();
  const lang = useLanguage();
  const plan = useQuery({
    queryKey: [
      "plan",
      profile.province,
      profile.periodPrev,
      profile.periodNow,
      profile.favoriteRecipeIds,
      profile.overrides,
      profile.adults,
      profile.children,
      profile.childFactorPermille,
      profile.foodBudget,
      profile.laukSayurEnvelope,
      profile.plan,
    ],
    queryFn: () => postPlan(profile),
    placeholderData: (previous) => previous,
  });
  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  const commodities = useQuery({ queryKey: ["commodities"], queryFn: getCommodities });

  const data = plan.isError ? undefined : plan.data?.data;
  const swaps = useActiveSwaps();
  const active = data ? deriveActivePlan(data, [], swaps) : null;
  const savedTotal = active?.acceptedSavings ?? null;
  // Savings of the first swap that is still only a suggestion: the "potensi" in the envelope link.
  const openSwap = active?.suggestions.find((c) => c.kind === "swap");

  // One entry per dish with accepted swaps (engine order).
  const dishes = acceptedSwapsByDish(active?.accepted ?? []);

  const nameFor = (list: { id: string; name_id: string; name_en: string }[] | undefined, id: string | null) => {
    const item = list?.find((x) => x.id === id);
    return item ? nameOf(lang, item) : id ? nameOf(lang, { id }) : "";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-0.5">
        <h1 className="text-[28px] font-extrabold leading-tight">{t("dompet.title")}</h1>
        <p className="text-sm text-ink-muted">{periodLabel(lang, profile.periodNow)}</p>
      </div>
      {data ? <SourceScope scope={data.province} period={data.period} /> : null}

      {plan.isPending ? <Skeleton lines={4} /> : null}
      {plan.isError ? <ErrorState error={plan.error} onRetry={() => plan.refetch()} /> : null}

      {data ? (
        <>
          <HouseholdCard profile={profile} planTotal={active?.totalForDisplay ?? data.plan.total} testId="dompet-free" />
          <CookingBudgetCard
            profile={profile}
            planTotal={active?.totalForDisplay ?? data.plan.total}
            testId="dompet-cooking"
            swapSavings={openSwap?.savings ?? null}
          />

          <IconCard icon={SWAP_ICON} tone="bg-brand-soft text-green-deep">
            <p className="text-[15px] font-bold">{t("dompet.saved")}</p>
            {dishes.length === 0 ? (
              <p className="text-[13px] text-ink-muted" data-testid="dompet-hero">
                {t("dompet.savedNone")}
              </p>
            ) : (
              <p className="text-2xl font-extrabold text-brand" data-testid="dompet-hero">
                <MoneyText value={savedTotal ?? data.plan.total_savings} />
              </p>
            )}
          </IconCard>

          <div data-testid="dompet-breakdown">
            {dishes.length > 0 ? (
              <Card title={t("dompet.breakdown")} className="space-y-2">
                {dishes.map((dish) => (
                <details key={dish.recipeId} className="text-sm" data-testid="dompet-dish">
                  <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2">
                    <span className="min-w-0 [overflow-wrap:break-word] [word-break:normal]">
                      {nameFor(recipes.data?.data.recipes, dish.recipeId)} ·{" "}
                      {t("dompet.changeCount", { n: String(dish.changes.length) })}
                    </span>
                    <Island dot tone="save">
                      <MoneyText value={dish.savings} />
                    </Island>
                  </summary>
                  <ul className="mt-2 space-y-1 pl-4">
                    {dish.changes.map((change) => (
                      <li key={change.action_id} className="flex items-start justify-between gap-2">
                        <span className="min-w-0 [overflow-wrap:break-word] [word-break:normal]" data-testid="dompet-desc">
                          {t("dompet.breakdownLine", {
                            to: nameFor(commodities.data?.data.commodities, change.to_commodity),
                            from: nameFor(commodities.data?.data.commodities, change.from_commodity),
                            dish: nameFor(recipes.data?.data.recipes, change.recipe_id),
                          })}
                        </span>
                        <MoneyText value={change.savings} />
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
              </Card>
            ) : null}
          </div>

          <Link
            to="/app/tunda"
            className="block rounded-[20px] text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            data-testid="uang-deferred"
          >
            <IconCard icon={CLOCK_ICON} tone="bg-peach text-up">
              <b className="text-[15px]">{t("uang.deferred.title")}</b>
              <span className="text-[13px] text-ink-muted">{t("uang.deferred.body")}</span>
            </IconCard>
          </Link>
        </>
      ) : null}

      {data ? (
        <AuditFooter
          items={[
            { label: "now", snapshotId: data.price_snapshot_id, period: data.period, province: data.province },
          ]}
        />
      ) : null}
    </div>
  );
}
