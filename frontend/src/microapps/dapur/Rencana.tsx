/**
 * "Rencana": the month plan with one swap suggestion (bento-ui task 7.5, Requirement 9).
 * State machine per suggestion: Suggested -> Accepted (Terima) / Declined (Tolak); Batalkan returns to Suggested.
 * Totals are the engine's `baseline_total` and `total`; accept/decline are client-side choices only.
 */

import { useQuery } from "@tanstack/react-query";

import { BentoGrid } from "../../components/bento/BentoGrid";
import { Island } from "../../components/bento/Island";
import { Tile } from "../../components/bento/Tile";
import { AuditFooter, EmptyState, ErrorState, SavedNote, Skeleton } from "../../components/layout";
import { EngineLabel, MoneyText } from "../../components/money";
import { nameOf, useT } from "../../i18n";
import { getCommodities, getRecipes, postPlan } from "../../lib/api";
import { envelopeBar } from "../../lib/envelopeBar";
import { useLanguage } from "../../state/language";
import { type Profile, useProfile } from "../../state/profile";
import { acceptSwap, restoreSwap, skipSwap, swapsStore, undoAccept, useSwaps } from "../../state/swaps";

export type SuggestionState = "suggested" | "accepted" | "declined";

export function Rencana() {
  const profile = useProfile();
  if (!profile) return null;
  return <RencanaFor profile={profile} />;
}

function RencanaFor({ profile }: { profile: Profile }) {
  const t = useT();
  const lang = useLanguage();
  const swaps = useSwaps();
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
  const change = data?.plan.changes.find((c) => c.kind === "swap" && c.recipe_id && c.rule_id);
  const recipeId = change?.recipe_id ?? "";
  const ruleId = change?.rule_id ?? "";

  const state: SuggestionState = swaps.accepted.some((a) => a.recipeId === recipeId && a.ruleId === ruleId)
    ? "accepted"
    : swaps.skipped.some((a) => a.recipeId === recipeId && a.ruleId === ruleId)
      ? "declined"
      : "suggested";

  const nameFor = (list: { id: string; name_id: string; name_en: string }[] | undefined, id: string | null) => {
    const item = list?.find((x) => x.id === id);
    return item ? nameOf(lang, item) : (id ?? "");
  };

  const shownTotal = data ? (state === "accepted" ? data.plan.total : data.plan.baseline_total) : null;
  const bar = data && shownTotal !== null ? envelopeBar(shownTotal, data.plan.budget) : { fill: 0, marker: 0, over: false };
  const over = bar.over;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("rencana.title")}</h1>

      {plan.isPending ? <Skeleton lines={4} /> : null}
      {plan.isError && !data ? <ErrorState error={plan.error} onRetry={() => plan.refetch()} /> : null}
      {plan.isError && data ? <SavedNote /> : null}

      {data && shownTotal !== null ? (
        <BentoGrid>
          <Tile variant="colored" color="graphite" span={2} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm">{state === "accepted" ? t("rencana.afterChange") : t("rencana.total")}</p>
              <EngineLabel />
            </div>
            <p className="text-3xl font-bold" data-testid="rencana-total">
              <MoneyText value={shownTotal} />
            </p>
            <div
              role="progressbar"
              aria-label={t("rencana.progress")}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={bar.fill}
              className="relative h-3 rounded-pill bg-white/25"
            >
              <div
                className={`h-3 rounded-pill ${over ? "bg-up-on-dark" : "bg-save-on-dark"}`}
                style={{ width: `${bar.fill}%` }}
              />
              <div
                aria-hidden="true"
                data-testid="envelope-marker"
                className="absolute -top-1 h-5 w-0.5 bg-white"
                style={{ left: `${bar.marker}%` }}
              />
            </div>
            <p className="text-sm">
              {t("rencana.envelope")}: <MoneyText value={data.plan.budget} />
            </p>
          </Tile>

          {change ? (
            <Tile variant="colored" color="purple" span={2} className="space-y-3" as="section">
              <p className="font-semibold" data-testid="suggestion-text">
                {t("rencana.suggestion", {
                  to: nameFor(commodities.data?.data.commodities, change.to_commodity),
                  from: nameFor(commodities.data?.data.commodities, change.from_commodity),
                  dish: nameFor(recipes.data?.data.recipes, change.recipe_id),
                })}
              </p>
              <Island dot tone="save">
                <MoneyText value={change.savings} />
              </Island>

              {state === "suggested" ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => acceptSwap(recipeId, ruleId)}
                    className="min-h-11 min-w-11 flex-1 rounded-pill bg-white px-4 font-semibold text-ink"
                  >
                    {t("rencana.accept")}
                  </button>
                  <button
                    type="button"
                    onClick={() => skipSwap(recipeId, ruleId, profile.periodNow)}
                    className="min-h-11 min-w-11 flex-1 rounded-pill border border-white px-4 font-semibold text-white"
                  >
                    {t("rencana.decline")}
                  </button>
                </div>
              ) : null}

              {state === "accepted" ? (
                <div className="space-y-2">
                  <p role="status" className="text-sm">
                    {t("rencana.accepted")}
                  </p>
                  <button
                    type="button"
                    onClick={() => swapsStore.update((s) => undoAccept(s, recipeId, ruleId))}
                    className="min-h-11 min-w-11 rounded-pill border border-white px-4 font-semibold text-white"
                  >
                    {t("rencana.undo")}
                  </button>
                </div>
              ) : null}

              {state === "declined" ? (
                <div className="space-y-2">
                  <p role="status" className="text-sm">
                    {t("rencana.declined")}
                  </p>
                  <p className="text-sm" data-testid="alternatives">
                    {t("rencana.alternatives")}
                  </p>
                  <button
                    type="button"
                    onClick={() => restoreSwap(recipeId, ruleId)}
                    className="min-h-11 min-w-11 rounded-pill border border-white px-4 font-semibold text-white"
                  >
                    {t("rencana.undo")}
                  </button>
                </div>
              ) : null}
            </Tile>
          ) : (
            <Tile variant="white" span={2}>
              <EmptyState>{t("rencana.empty")}</EmptyState>
            </Tile>
          )}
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
