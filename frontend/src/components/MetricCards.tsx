/**
 * The two money cards of polish-v2 C01 (Requirements 2.1-2.7, 2.10), restyled for buku-resep
 * batch B. Each card reads exactly one engine field through lib/metrics.ts: the cooking budget from
 * POST /budget/impact, the household balance from POST /dompet/breathing-room. No arithmetic here;
 * shortfall is the engine's `over_by`. The proportion bar is layout only: segment widths are
 * whole-percent ratios of Engine integers (lib/proportion.ts).
 */

import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { type MessageKey, periodLabel, useT } from "../i18n";
import { postBreathingRoom, postBudgetImpact } from "../lib/api";
import { formatRupiah } from "../lib/format";
import { METRICS } from "../lib/metrics";
import { direction, type Rupiah } from "../lib/money";
import { barWhole, segmentWidths } from "../lib/proportion";
import { useLanguage } from "../state/language";
import type { Profile } from "../state/profile";
import { Card } from "./ui";

interface CardProps {
  profile: Profile;
  /** Engine plan total (rupiah) of the active plan; cards wait until it is known. */
  planTotal: Rupiah | undefined;
  testId: string;
}

/** Envelope card: "Sisa …" on sage, "Kurang …" on peach with a link to the smart swaps. */
export function CookingBudgetCard({
  profile,
  planTotal,
  testId,
  swapSavings,
}: CardProps & {
  /** Engine savings of the first open swap, shown as "potensi" in the link. */
  swapSavings?: Rupiah | null;
}) {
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
  const short = value ? direction(value.over_by) === "up" : false;
  const rice = profile.plan.staples.length > 0 ? t("metric.riceIncluded") : t("metric.riceExcluded");

  return (
    <Card tone={short ? "peach" : "sage"} className="space-y-1.5" data-testid="envelope-card">
      <p className={`text-xs font-extrabold uppercase ${short ? "text-up" : "text-green-deep"}`}>
        {t(metric.labelKey as MessageKey)}
      </p>
      <p className={`text-2xl font-extrabold ${short ? "text-up" : "text-green-deep"}`} data-testid={testId}>
        {value
          ? short
            ? t("metric.short", { amount: formatRupiah(value.over_by, "magnitude") })
            : t("metric.left", { amount: formatRupiah(value.remaining, "magnitude") })
          : impact.isError
            ? t("metric.notAvailable")
            : "\u2026"}
      </p>
      {short ? <p className="text-[13px] leading-snug text-ink-soft">{t("uang.shortfallBody")}</p> : null}
      <p className="text-xs text-ink-soft">
        {t(metric.scopeKey as MessageKey, { period: periodLabel(lang, profile.periodNow) })} {rice}
      </p>
      <p className="text-xs text-ink-soft" data-testid="monthly-estimate-note">
        {t("rencana.total")}. {t("rencana.monthlyNote")}
      </p>
      {short ? (
        <Link
          to="/app/dapur?tab=harga"
          className="inline-flex min-h-11 items-center self-start rounded-xl bg-card px-3.5 text-sm font-extrabold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          data-testid="envelope-swap-link"
        >
          {swapSavings ? t("uang.shortfallAction", { amount: formatRupiah(swapSavings, "magnitude") }) : t("uang.shortfallActionPlain")}
        </Link>
      ) : null}
    </Card>
  );
}

const SEGMENT_CLASS: Record<string, string> = {
  installments: "bg-tile-graphite",
  lauk_sayur: "bg-tile-coral",
  makan_lainnya: "bg-[#E0A040]",
};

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

  const parts = value ? [value.fixed_installments, ...value.envelopes.map((e) => e.amount)] : [];
  const keys = value ? ["installments", ...value.envelopes.map((e) => e.id)] : [];
  const widths = value ? segmentWidths(parts, barWhole(parts, value.remaining)) : [];
  const short = value ? direction(value.over_by) === "up" : false;

  return (
    <Card className="space-y-3.5" data-testid="household-card">
      <div className="flex flex-col gap-0.5">
        <p className="text-[13px] font-bold text-ink-muted">{t(metric.labelKey as MessageKey)}</p>
        {!hasIncome ? (
          <>
            <p className="text-[32px] font-extrabold leading-tight tracking-tight" data-testid={testId}>
              {t("metric.notAvailable")}
            </p>
            <p className="text-xs text-ink-muted">{t("metric.needIncome")}</p>
          </>
        ) : (
          <>
            <p
              className={`text-[32px] font-extrabold leading-tight tracking-tight ${short ? "text-up" : "text-brand"}`}
              data-testid={testId}
            >
              {value
                ? short
                  ? t("metric.short", { amount: formatRupiah(value.over_by, "magnitude") })
                  : t("metric.left", { amount: formatRupiah(value.remaining, "magnitude") })
                : room.isError
                  ? t("metric.notAvailable")
                  : "\u2026"}
            </p>
            <p className="text-xs text-ink-muted">
              {t(metric.scopeKey as MessageKey, { period: periodLabel(lang, profile.periodNow) })}
            </p>
          </>
        )}
      </div>
      {value ? (
        <>
          <div
            role="img"
            aria-label={t("uang.barLabel")}
            className="flex h-3 overflow-hidden rounded-full bg-brand-soft"
            data-testid="household-bar"
          >
            {widths.map((w, i) => (
              <span key={keys[i]} className={SEGMENT_CLASS[keys[i] ?? ""] ?? "bg-edge"} style={{ width: `${w}%` }} />
            ))}
          </div>
          <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm" aria-label={t("metric.items")}>
            <li className="grid grid-cols-[12px_minmax(0,1fr)_auto] items-center gap-2.5">
              <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-[3px] ${SEGMENT_CLASS.installments}`} />
              <span>{t("metric.item.installments")}</span>
              <b className="tabular whitespace-nowrap">{formatRupiah(value.fixed_installments, "magnitude")}</b>
            </li>
            {value.envelopes.map((e) => (
              <li key={e.id} className="grid grid-cols-[12px_minmax(0,1fr)_auto] items-center gap-2.5">
                <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-[3px] ${SEGMENT_CLASS[e.id] ?? "bg-edge"}`} />
                <span>{itemName(e.id)}</span>
                <b className="tabular whitespace-nowrap">{formatRupiah(e.amount, "magnitude")}</b>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Card>
  );
}
