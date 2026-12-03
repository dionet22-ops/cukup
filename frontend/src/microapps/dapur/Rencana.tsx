/**
 * "Rencana": the month plan with one swap suggestion (bento-ui task 7.5, Requirement 9).
 * State machine per suggestion: Suggested -> Accepted (Terima) / Declined (Tetap pakai); Batalkan returns to Suggested.
 * Totals are the engine's `baseline_total` and `total`; accept/decline are client-side choices only.
 * polish-v2 task 4.7: the shown total, excess and balance come from `deriveActivePlan`; the preview is
 * labelled "Usulan · belum diterapkan"; a failed action keeps the previous decisions and offers retry.
 * polish-v2 task 6.4: the Decision_Card (Requirement 4). Meal count, meal period, Potential_Savings,
 * total after the change and remaining gap all come from engine output; a missing one shows
 * "tidak tersedia" and disables "Terima perubahan" (`decisionCardEnabled`).
 */

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";

import { BentoGrid } from "../../components/bento/BentoGrid";
import { Tile } from "../../components/bento/Tile";
import { AuditFooter, EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { EngineLabel, MoneyText } from "../../components/money";
import { SourceScope } from "../../components/SourceScope";
import { nameOf, useT } from "../../i18n";
import { getCommodities, getRecipes, postPlan } from "../../lib/api";
import { dishName } from "../../lib/displayName";
import { envelopeBar } from "../../lib/envelopeBar";
import type { Lang } from "../../lib/format";
import { direction } from "../../lib/money";
import { useLanguage } from "../../state/language";
import { deriveActivePlan } from "../../state/activePlan";
import { activeSwapsStore, useActiveProfile, useActiveSwaps } from "../../state/activeSlot";
import type { Profile } from "../../state/profile";
import { acceptSwap, restoreSwap, skipSwap, undoAccept } from "../../state/swaps";
import { decisionCardEnabled, decisionCardFacts } from "./decisionCard";
import { SavedScheduleCard } from "./SavedScheduleCard";

export type SuggestionState = "suggested" | "accepted" | "declined";

export function Rencana() {
  const profile = useActiveProfile();
  if (!profile) return null;
  return <RencanaFor profile={profile} />;
}

/** "2026-11-01" -> "1 Nov 2026" (id) / "1 Nov 2026" (en). Calendar formatting only, no money. */
function formatIsoDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1)));
}

function RencanaFor({ profile }: { profile: Profile }) {
  const t = useT();
  const lang = useLanguage();
  const swaps = useActiveSwaps();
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

  // Requirement 13.2: after a failed request, a previously loaded plan is not shown as current.
  const data = plan.isError ? undefined : plan.data?.data;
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
    return item ? nameOf(lang, item) : id ? nameOf(lang, { id }) : "";
  };

  // Requirement 3.9: a failed accept/reject/undo keeps the previous decisions and shows a retry error.
  const [failedAction, setFailedAction] = useState<(() => void) | null>(null);
  const run = (action: (store: ReturnType<typeof activeSwapsStore>) => void) => {
    const store = activeSwapsStore();
    const previous = store.get();
    try {
      action(store);
      setFailedAction(null);
    } catch {
      try {
        store.set(previous);
      } catch {
        // storage unavailable: the previous in-memory decisions stay in place
      }
      setFailedAction(() => () => run(action));
    }
  };

  const active = data ? deriveActivePlan(data, [], swaps) : null;
  const shownTotal = active ? active.totalForDisplay : null;
  const bar = data && shownTotal !== null ? envelopeBar(shownTotal, data.plan.budget) : { fill: 0, marker: 0, over: false };
  const over = bar.over;

  // Active_Plan with this Suggestion accepted: the "total after the change" (Requirement 4.4, 4.7).
  const afterView =
    data && change && state === "suggested"
      ? deriveActivePlan(data, [], {
          accepted: [...swaps.accepted, { recipeId, ruleId }],
          skipped: swaps.skipped.filter((s) => !(s.recipeId === recipeId && s.ruleId === ruleId)),
        })
      : null;
  const facts = data && change ? decisionCardFacts(change, data.period, afterView) : null;
  const canAccept = facts ? decisionCardEnabled(facts) : false;

  const fromName = change ? nameFor(commodities.data?.data.commodities, change.from_commodity) : "";
  const toName = change ? nameFor(commodities.data?.data.commodities, change.to_commodity) : "";
  const originalDish = change ? nameFor(recipes.data?.data.recipes, change.recipe_id) : "";
  // money-first R1.6: "A → B" when the accepted swap renames the dish (names come from the engine).
  const swappedDish = change ? dishName({ ...change, recipe_id: change.recipe_id ?? undefined, id: change.recipe_id ?? undefined, name_id: originalDish, name_en: originalDish }, lang) : "";
  const hasNewName = change !== undefined && swappedDish !== originalDish;
  const dishLabel = hasNewName ? `${originalDish} \u2192 ${swappedDish}` : originalDish;

  const unavailable = <span className="text-ink-muted">{t("rencana.unavailable")}</span>;
  const actionClass =
    "min-h-11 min-w-11 rounded-pill px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("rencana.title")}</h1>
      {data ? <SourceScope scope={data.province} period={data.period} /> : null}

      {plan.isPending ? <Skeleton lines={4} /> : null}
      {plan.isError ? <ErrorState error={plan.error} onRetry={() => plan.refetch()} /> : null}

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
            <p className="text-xs" data-testid="rencana-monthly-note">
              {t("rencana.monthlyNote")}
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
                className="h-3 rounded-l-pill bg-save-on-dark"
                style={{ width: `${over ? bar.marker : bar.fill}%` }}
              />
              {over ? (
                <div
                  data-testid="envelope-overrun"
                  className="absolute top-0 h-3 rounded-r-pill bg-up-on-dark"
                  style={{ left: `${bar.marker}%`, width: `${bar.fill - bar.marker}%` }}
                />
              ) : null}
              <div
                aria-hidden="true"
                data-testid="envelope-marker"
                className="absolute -top-1 h-5 w-0.5 bg-white"
                style={{ left: `${bar.marker}%` }}
              />
            </div>
            <p className="text-sm" data-testid="envelope-limit">
              {t("rencana.limit")}: <MoneyText value={data.plan.budget} />
            </p>
            {over && active ? (
              <p className="text-sm font-semibold" data-testid="rencana-over">
                {t("rencana.overBudget")} <MoneyText value={active.overBudgetBy} />
              </p>
            ) : active ? (
              <p className="text-sm" data-testid="rencana-balance">
                {t("rencana.balance")}: <MoneyText value={active.balance} />
              </p>
            ) : null}
          </Tile>

          {change && facts ? (
            <Tile variant="white" span={2} className="space-y-3" as="section">
              {state === "suggested" ? (
                <p
                  className="inline-block rounded-pill bg-brand-soft px-3 py-1 text-xs font-bold uppercase tracking-wide text-brand"
                  data-testid="preview-label"
                >
                  {t("rencana.preview")}
                </p>
              ) : null}

              <h2 className="text-xl font-bold" data-testid="suggestion-text">
                {t("rencana.decisionTitle", { dish: originalDish })}
              </h2>

              <dl className="space-y-2 text-sm" data-testid="decision-swap">
                <div className="rounded-tile border border-line p-3">
                  <dt className="text-ink-muted">{t("rencana.currentIngredient")}</dt>
                  <dd className="text-base font-semibold" data-testid="decision-from">
                    {fromName}
                  </dd>
                </div>
                <p aria-hidden="true" className="text-center text-brand">
                  ↓
                </p>
                <div className="rounded-tile bg-brand-soft p-3">
                  <dt className="text-ink-muted">{t("rencana.newIngredient")}</dt>
                  <dd className="text-base font-semibold" data-testid="decision-to">
                    {toName}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-3">
                  <dt className="text-ink-muted">{t("rencana.dish")}</dt>
                  <dd className="font-semibold" data-testid="decision-dish">
                    {dishLabel}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-3">
                  <dt className="text-ink-muted">{t("rencana.affectedMeals")}</dt>
                  <dd className="font-semibold" data-testid="decision-meals">
                    {facts.mealCount !== null ? t("rencana.mealCount", { n: String(facts.mealCount) }) : unavailable}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-3">
                  <dt className="text-ink-muted">{t("rencana.mealPeriod")}</dt>
                  <dd className="font-semibold" data-testid="decision-period">
                    {facts.mealPeriod
                      ? `${formatIsoDate(facts.mealPeriod.start, lang)} – ${formatIsoDate(facts.mealPeriod.end, lang)}`
                      : unavailable}
                  </dd>
                </div>
              </dl>

              <p className="text-sm text-ink-soft">{t("rencana.checkFit")}</p>

              {state === "suggested" ? (
                <>
                  <div className="rounded-tile bg-brand p-4 text-white" data-testid="decision-savings">
                    <p className="text-sm font-semibold">{t("rencana.potentialSavings")}</p>
                    <p className="text-3xl font-bold">
                      {facts.potentialSavings !== null ? <MoneyText value={facts.potentialSavings} /> : t("rencana.unavailable")}
                    </p>
                  </div>

                  <div className="flex flex-wrap justify-between gap-x-3 text-sm">
                    <span className="text-ink-muted">{t("rencana.totalAfter")}</span>
                    <span className="font-semibold" data-testid="decision-total-after">
                      {facts.totalAfter !== null ? <MoneyText value={facts.totalAfter} /> : unavailable}
                    </span>
                  </div>

                  {facts.remainingGap !== null && direction(facts.remainingGap) === "up" ? (
                    <p className="text-sm font-semibold text-up" data-testid="decision-gap">
                      {t("rencana.notEnough")} <MoneyText value={facts.remainingGap} />
                    </p>
                  ) : null}

                  {canAccept ? null : (
                    <p className="text-sm" data-testid="decision-facts-missing">
                      {t("rencana.factsMissing")}
                    </p>
                  )}
                </>
              ) : null}

              {failedAction ? (
                <div role="alert" className="space-y-2 text-sm">
                  <p>{t("rencana.actionFailed")}</p>
                  <button type="button" onClick={failedAction} className={`${actionClass} border border-ink text-ink`}>
                    {t("rencana.retry")}
                  </button>
                </div>
              ) : null}

              {state === "suggested" ? (
                <div className="space-y-2 text-center">
                  <button
                    type="button"
                    disabled={!canAccept}
                    onClick={() => run((store) => acceptSwap(recipeId, ruleId, store))}
                    className={`${actionClass} w-full bg-brand text-white disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-muted`}
                  >
                    {t("rencana.accept")}
                  </button>
                  <button
                    type="button"
                    onClick={() => run((store) => skipSwap(recipeId, ruleId, profile.periodNow, store))}
                    className={`${actionClass} w-full text-brand`}
                  >
                    {t("rencana.keep", { item: fromName })}
                  </button>
                  <p className="text-xs text-ink-muted" data-testid="decision-undo-note">
                    {t("rencana.undoNote")}
                  </p>
                </div>
              ) : null}

              {state === "accepted" ? (
                <div className="space-y-2">
                  {failedAction ? null : (
                    <p role="status" className="text-sm">
                      {t("rencana.accepted")}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => run((store) => store.update((s) => undoAccept(s, recipeId, ruleId)))}
                      className={`${actionClass} border border-ink text-ink`}
                    >
                      {t("rencana.undo")}
                    </button>
                    <Link
                      to="/app/dapur?tab=jadwal"
                      className={`${actionClass} inline-flex items-center justify-center bg-brand text-white`}
                      data-testid="back-to-dapur"
                    >
                      {t("rencana.backToDapur")}
                    </Link>
                  </div>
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
                    onClick={() => run((store) => restoreSwap(recipeId, ruleId, store))}
                    className={`${actionClass} border border-ink text-ink`}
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

      <SavedScheduleCard profile={profile} />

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
