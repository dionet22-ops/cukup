/**
 * "Dompet": free money left and what Dapur saved this month (bento-ui task 7.9, Requirement 14).
 * Hero is the engine's `total_savings`; the breakdown lists each change's engine `savings`. No arithmetic here.
 */

import { useQuery } from "@tanstack/react-query";

import { BentoGrid } from "../../components/bento/BentoGrid";
import { Island } from "../../components/bento/Island";
import { Tile } from "../../components/bento/Tile";
import { AuditFooter, EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { EngineLabel, MoneyText } from "../../components/money";
import { nameOf, useT } from "../../i18n";
import { getCommodities, getRecipes, postBreathingRoom, postPlan } from "../../lib/api";
import { useLanguage } from "../../state/language";
import { type Profile, useProfile } from "../../state/profile";

export function Dompet() {
  const profile = useProfile();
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

  const data = plan.data?.data;
  const hasIncome = Boolean(profile.income && profile.installments);
  const room = useQuery({
    queryKey: [
      "breathing-room",
      profile.income,
      profile.installments,
      profile.foodBudget,
      profile.laukSayurEnvelope,
      data?.plan.total,
    ],
    queryFn: () => postBreathingRoom(profile, data!.plan.total),
    enabled: hasIncome && Boolean(data),
  });
  const roomData = room.data?.data.breathing_room;

  const nameFor = (list: { id: string; name_id: string; name_en: string }[] | undefined, id: string | null) => {
    const item = list?.find((x) => x.id === id);
    return item ? nameOf(lang, item) : (id ?? "");
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("dompet.title")}</h1>

      {plan.isPending ? <Skeleton lines={4} /> : null}
      {plan.isError && !data ? <ErrorState error={plan.error} onRetry={() => plan.refetch()} /> : null}

      {data ? (
        <BentoGrid>
          <Tile variant="colored" color="teal" span={2} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm">{t("dompet.saved")}</p>
              <EngineLabel />
            </div>
            <p className="text-3xl font-bold" data-testid="dompet-hero">
              <MoneyText value={data.plan.total_savings} />
            </p>
          </Tile>

          {roomData ? (
            <Tile variant="white" span={2} className="space-y-2">
              <p className="text-sm text-ink-soft">{t("dompet.free")}</p>
              <p className="text-2xl font-bold" data-testid="dompet-free">
                <MoneyText value={roomData.remaining} />
              </p>
            </Tile>
          ) : null}

          <Tile variant="white" span={2} className="space-y-3" as="section">
            <h2 className="font-semibold">{t("dompet.breakdown")}</h2>
            {data.plan.changes.length === 0 ? (
              <EmptyState>{t("dompet.empty")}</EmptyState>
            ) : (
              <ul className="space-y-2" data-testid="dompet-breakdown">
                {data.plan.changes.map((change) => (
                  <li key={change.action_id} className="flex items-center justify-between gap-2 text-sm">
                    <span>
                      {change.kind === "swap"
                        ? t("dompet.breakdownLine", {
                            to: nameFor(commodities.data?.data.commodities, change.to_commodity),
                            from: nameFor(commodities.data?.data.commodities, change.from_commodity),
                            dish: nameFor(recipes.data?.data.recipes, change.recipe_id),
                          })
                        : lang === "en"
                          ? change.description_en
                          : change.description_id}
                    </span>
                    <Island dot tone="save">
                      <MoneyText value={change.savings} />
                    </Island>
                  </li>
                ))}
              </ul>
            )}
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
