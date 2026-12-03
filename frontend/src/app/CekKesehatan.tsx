/**
 * "Cek kesehatan uang" (money-first R2.2-R2.4): compact rows, each one Engine fact and one existing
 * action. The row color follows the fact (short = peach, enough = sage, unknown = white); the UI
 * computes no score and no grade. A fact that is unavailable says so and shows no number. The
 * Tagihan row is labelled "Segera" because the module is not built. Rows only link to screens that
 * already exist (smart swaps, Dapur, Tunda); nothing here advises what to buy, borrow or invest.
 */

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { useT } from "../i18n";
import { postScheduleCost } from "../lib/api";
import { formatRupiah } from "../lib/format";
import { direction } from "../lib/money";
import { useActiveSchedule, useActiveWishlist } from "../state/activeSlot";
import type { Profile } from "../state/profile";
import { countedSavings, effectiveStatus } from "../state/wishlist";
import { useClock } from "./clock";
import { useMoneySnapshot } from "./moneySnapshot";

type Tone = "short" | "enough" | "unknown" | "soon";

const TONE_CLASS: Record<Tone, string> = {
  short: "bg-peach text-ink",
  enough: "bg-brand-soft text-ink",
  unknown: "bg-card text-ink",
  soon: "border border-dashed border-edge bg-transparent text-ink-muted",
};
const FACT_CLASS: Record<Tone, string> = {
  short: "text-up",
  enough: "text-green-deep",
  unknown: "text-ink",
  soon: "text-ink-muted",
};

const ACTION =
  "inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-card px-3 ring-1 ring-black/10 text-center text-[13px] font-extrabold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

function Row({
  id,
  tone,
  label,
  fact,
  action,
}: {
  id: string;
  tone: Tone;
  label: string;
  fact: ReactNode;
  action?: { to: string; text: string };
}) {
  return (
    <li
      className={`flex flex-col items-start gap-2 rounded-[18px] px-3.5 py-3 ${TONE_CLASS[tone]}`}
      data-testid={`cek-row-${id}`}
      data-tone={tone}
    >
      <div className="flex w-full min-w-0 flex-col gap-0.5">
        <span className="text-xs font-bold text-ink-muted">{label}</span>
        <span className={`text-[15px] font-extrabold leading-snug ${FACT_CLASS[tone]}`} data-testid={`cek-fact-${id}`}>
          {fact}
        </span>
      </div>
      {action ? (
        <Link to={action.to} className={ACTION}>
          {action.text}
        </Link>
      ) : null}
    </li>
  );
}

function EnvelopeRow({ profile }: { profile: Profile | null }) {
  const t = useT();
  const { impact, plan, active } = useMoneySnapshot(profile);
  const value = impact.data?.data.impact;
  const unavailable = profile === null || plan.isError || impact.isError;
  const short = value ? direction(value.over_by) === "up" : false;
  // Savings of the first swap that is still only a suggestion (Engine value).
  const openSwap = active?.suggestions.find((c) => c.kind === "swap");

  const fact = unavailable
    ? t("metric.notAvailable")
    : value
      ? short
        ? t("metric.short", { amount: formatRupiah(value.over_by, "magnitude") })
        : t("metric.left", { amount: formatRupiah(value.remaining, "magnitude") })
      : t("cek.loading");
  const tone: Tone = unavailable || !value ? "unknown" : short ? "short" : "enough";
  const swapText =
    short && openSwap?.savings
      ? t("uang.shortfallAction", { amount: formatRupiah(openSwap.savings, "magnitude") })
      : t("uang.shortfallActionPlain");

  return (
    <Row
      id="envelope"
      tone={tone}
      label={t("metric.cooking.label")}
      fact={fact}
      action={{ to: "/app/dapur?tab=harga", text: swapText }}
    />
  );
}

function ScheduleRow({ profile }: { profile: Profile | null }) {
  const t = useT();
  const { saved } = useActiveSchedule();
  const cost = useQuery({
    queryKey: [
      "scheduleCost",
      profile?.province,
      profile?.periodNow,
      profile?.adults,
      profile?.children,
      profile?.childFactorPermille,
      profile?.overrides,
      saved,
    ],
    queryFn: () => postScheduleCost(profile as Profile, saved),
    enabled: profile !== null && saved.length > 0,
  });
  const data = cost.isError ? undefined : cost.data?.data;

  let fact: string;
  let tone: Tone = "unknown";
  if (profile === null || saved.length === 0) fact = t("cek.jadwal.none");
  else if (cost.isError) fact = t("metric.notAvailable");
  else if (!data) fact = t("cek.loading");
  else if (!data.complete) fact = t("beranda.today.incomplete");
  else fact = t("cek.jadwal.estimate", { amount: formatRupiah(data.total, "magnitude") });
  if (data && !data.complete) tone = "short";

  return (
    <Row
      id="jadwal"
      tone={tone}
      label={t("cek.jadwal.label")}
      fact={fact}
      action={{ to: "/app/dapur", text: t("beranda.heroAction") }}
    />
  );
}

// Still waiting for the family: saving, cooling off, due for a decision, or postponed.
const WAITING = ["saved", "cooling", "evaluate", "postponed"] as const;

function TundaRow() {
  const t = useT();
  const clock = useClock();
  const items = useActiveWishlist();
  const now = clock().getTime();
  // A count of items, not money. Dropped wishes are not counted.
  const waiting = countedSavings(items).filter((i) => (WAITING as readonly string[]).includes(effectiveStatus(i, now))).length;
  return (
    <Row
      id="tunda"
      tone={waiting > 0 ? "short" : "unknown"}
      label={t("cek.tunda.label")}
      fact={waiting > 0 ? t("cek.tunda.waiting", { n: String(waiting) }) : t("cek.tunda.none")}
      action={{ to: "/app/tunda", text: t("cek.tunda.action") }}
    />
  );
}

export function CekKesehatan({ profile }: { profile: Profile | null }) {
  const t = useT();
  return (
    <section aria-label={t("cek.title")} className="flex flex-col gap-2.5" data-testid="cek-kesehatan">
      <h2 className="text-[17px] font-extrabold text-ink">{t("cek.title")}</h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        <EnvelopeRow profile={profile} />
        <ScheduleRow profile={profile} />
        <TundaRow />
        <Row id="tagihan" tone="soon" label={t("cek.tagihan.label")} fact={t("cek.tagihan.soon")} />
      </ul>
    </section>
  );
}
