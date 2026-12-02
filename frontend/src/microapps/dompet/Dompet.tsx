/**
 * "Dompet": free money left and what Dapur saved this month (bento-ui task 7.9, Requirement 14).
 * Hero is the engine's `total_savings`; the breakdown lists each change's engine `savings`. No arithmetic here.
 */

import { useQuery } from "@tanstack/react-query";

import { BentoGrid } from "../../components/bento/BentoGrid";
import { Island } from "../../components/bento/Island";
import { Tile } from "../../components/bento/Tile";
import { CookingBudgetCard, HouseholdCard } from "../../components/MetricCards";
import { AuditFooter, EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { EngineLabel, MoneyText } from "../../components/money";
import { SourceScope } from "../../components/SourceScope";
import { nameOf, useT } from "../../i18n";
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

  // One entry per dish with accepted swaps (engine order).
  const dishes = acceptedSwapsByDish(active?.accepted ?? []);

  const nameFor = (list: { id: string; name_id: string; name_en: string }[] | undefined, id: string | null) => {
    const item = list?.find((x) => x.id === id);
    return item ? nameOf(lang, item) : id ? nameOf(lang, { id }) : "";
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("dompet.title")}</h1>
      {data ? <SourceScope scope={data.province} period={data.period} /> : null}

      {plan.isPending ? <Skeleton lines={4} /> : null}
      {plan.isError ? <ErrorState error={plan.error} onRetry={() => plan.refetch()} /> : null}

      {data ? (
        <BentoGrid>
          <Tile variant="colored" color="green" span={2} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm">{t("dompet.saved")}</p>
              <EngineLabel />
            </div>
            {dishes.length === 0 ? (
              <p className="text-base font-semibold" data-testid="dompet-hero">
                {t("dompet.savedNone")}
              </p>
            ) : (
              <p className="text-3xl font-bold" data-testid="dompet-hero">
                <MoneyText value={savedTotal ?? data.plan.total_savings} />
              </p>
            )}
          </Tile>

          <CookingBudgetCard profile={profile} planTotal={active?.totalForDisplay ?? data.plan.total} testId="dompet-cooking" />
          <HouseholdCard profile={profile} planTotal={active?.totalForDisplay ?? data.plan.total} testId="dompet-free" />

          <Tile variant="white" span={2} className="space-y-3" as="section">
            <h2 className="font-semibold">{t("dompet.breakdown")}</h2>
            <div data-testid="dompet-breakdown" className="space-y-2">
              {dishes.length === 0 ? <EmptyState>{t("dompet.empty")}</EmptyState> : null}
              {dishes.map((dish) => (
                <details key={dish.recipeId} className="text-sm" data-testid="dompet-dish">
                  <summary className="flex cursor-pointer items-center justify-between gap-2">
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
            </div>
          </Tile>
        </BentoGrid>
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
