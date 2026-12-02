/**
 * The two money cards of polish-v2 C01 (Requirements 2.1-2.7, 2.10). Each card reads exactly one
 * engine field through lib/metrics.ts: the cooking budget from POST /budget/impact, the household
 * balance from POST /dompet/breathing-room. No arithmetic here; shortfall is the engine's `over_by`.
 */

import { useQuery } from "@tanstack/react-query";

import { type MessageKey, periodLabel, useT } from "../i18n";
import { postBreathingRoom, postBudgetImpact } from "../lib/api";
import { formatRupiah } from "../lib/format";
import { METRICS } from "../lib/metrics";
import { direction, type Rupiah } from "../lib/money";
import { useLanguage } from "../state/language";
import type { Profile } from "../state/profile";
import { Tile } from "./bento/Tile";

interface CardProps {
  profile: Profile;
  /** Engine plan total (rupiah) of the active plan; cards wait until it is known. */
  planTotal: Rupiah | undefined;
  testId: string;
}

export function CookingBudgetCard({ profile, planTotal, testId }: CardProps) {
  const t = useT();
  const lang = useLanguage();
  const metric = METRICS.cooking_budget_balance;
  // `planTotal` is the monthly estimate from favourite dishes, not the saved Dapur schedule.
  const impact = useQuery({
    queryKey: ["budget-impact", profile.laukSayurEnvelope, planTotal],
    queryFn: () => postBudgetImpact(profile, planTotal!),
    enabled: planTotal !== undefined,
  });
  const value = impact.data?.data.impact;
  const rice = profile.plan.staples.length > 0 ? t("metric.riceIncluded") : t("metric.riceExcluded");

  return (
    <Tile variant="colored" color="green" span={2} className="space-y-1">
      <p className="text-sm">{t(metric.labelKey as MessageKey)}</p>
      <p className="text-2xl font-extrabold" data-testid={testId}>
        {value
          ? direction(value.over_by) === "up"
            ? t("metric.short", { amount: formatRupiah(value.over_by, "magnitude") })
            : t("metric.left", { amount: formatRupiah(value.remaining, "magnitude") })
          : impact.isError
            ? t("metric.notAvailable")
            : "\u2026"}
      </p>
      <p className="text-xs">
        {t(metric.scopeKey as MessageKey, { period: periodLabel(lang, profile.periodNow) })} {rice}
      </p>
      <p className="text-xs" data-testid="monthly-estimate-note">
        {t("rencana.total")}. {t("rencana.monthlyNote")}
      </p>
    </Tile>
  );
}

export function HouseholdCard({ profile, planTotal, testId }: CardProps) {
  const t = useT();
  const lang = useLanguage();
  const metric = METRICS.household_balance;
  const hasIncome = Boolean(profile.income && profile.installments);
  const room = useQuery({
    queryKey: [
      "breathing-room",
      profile.income,
      profile.installments,
      profile.foodBudget,
      profile.laukSayurEnvelope,
      planTotal,
    ],
    queryFn: () => postBreathingRoom(profile, planTotal!),
    enabled: hasIncome && planTotal !== undefined,
  });
  const value = room.data?.data.breathing_room;
  const itemName = (id: string) =>
    id === "lauk_sayur"
      ? t("metric.item.lauk_sayur")
      : id === "makan_lainnya"
        ? t("metric.item.makan_lainnya")
        : t("metric.item.other");

  return (
    <Tile variant="white" span={2} className="space-y-1">
      <p className="text-sm text-ink-soft">{t(metric.labelKey as MessageKey)}</p>
      {!hasIncome ? (
        <>
          <p className="text-2xl font-extrabold" data-testid={testId}>
            {t("metric.notAvailable")}
          </p>
          <p className="text-xs text-ink-soft">{t("metric.needIncome")}</p>
        </>
      ) : (
        <>
          <p className="text-2xl font-extrabold" data-testid={testId}>
            {value
              ? direction(value.over_by) === "up"
                ? t("metric.short", { amount: formatRupiah(value.over_by, "magnitude") })
                : t("metric.left", { amount: formatRupiah(value.remaining, "magnitude") })
              : room.isError
                ? t("metric.notAvailable")
                : "\u2026"}
          </p>
          <p className="text-xs text-ink-soft">
            {t(metric.scopeKey as MessageKey, { period: periodLabel(lang, profile.periodNow) })}
          </p>
          {value ? (
            <ul className="space-y-0.5 text-xs text-ink-soft" aria-label={t("metric.items")}>
              <li className="flex justify-between gap-2">
                <span>{t("metric.item.installments")}</span>
                <span className="tabular whitespace-nowrap">{formatRupiah(value.fixed_installments, "magnitude")}</span>
              </li>
              {value.envelopes.map((e) => (
                <li key={e.id} className="flex justify-between gap-2">
                  <span>{itemName(e.id)}</span>
                  <span className="tabular whitespace-nowrap">{formatRupiah(e.amount, "magnitude")}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </Tile>
  );
}
