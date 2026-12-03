/**
 * Money hero of the money-first Beranda (money-first R2.1): "Sisa uang bulan ini" with the
 * proportion bar (installments, food envelope, other meals). The figure is the Engine breathing
 * room (`remaining`, or `over_by` when short). The bar is layout only: whole-percent ratios of
 * Engine integers from lib/proportion.ts. Without income data, or when the request fails, the card
 * says so and shows no number.
 */

import { Link } from "react-router";

import { type MessageKey, useT } from "../i18n";
import { formatRupiah } from "../lib/format";
import { direction } from "../lib/money";
import { barWhole, segmentWidths } from "../lib/proportion";
import type { Profile } from "../state/profile";
import { useMoneySnapshot } from "./moneySnapshot";

const SEGMENT_CLASS: Record<string, string> = {
  installments: "bg-tile-graphite",
  lauk_sayur: "bg-tile-coral",
  makan_lainnya: "bg-[#E0A040]",
};

const ACTION =
  "flex min-h-11 shrink-0 items-center justify-center rounded-[14px] bg-card px-4 text-sm font-extrabold text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

export function MoneyHero({ profile }: { profile: Profile | null }) {
  const t = useT();
  const { room, plan, hasIncome } = useMoneySnapshot(profile);
  const value = room.data?.data.breathing_room;
  const unavailable = profile === null || !hasIncome || plan.isError || room.isError;
  const short = value ? direction(value.over_by) === "up" : false;

  const parts = value ? [value.fixed_installments, ...value.envelopes.map((e) => e.amount)] : [];
  const keys = value ? ["installments", ...value.envelopes.map((e) => e.id)] : [];
  const widths = value ? segmentWidths(parts, barWhole(parts, value.remaining)) : [];

  const figure = unavailable
    ? t("metric.notAvailable")
    : value
      ? short
        ? t("metric.short", { amount: formatRupiah(value.over_by, "magnitude") })
        : formatRupiah(value.remaining, "magnitude")
      : "\u2026";

  return (
    <section
      aria-label={t("moneyHero.title")}
      className="flex flex-col gap-3 rounded-[24px] bg-brand p-4 text-brand-ink shadow-[0_6px_18px_rgba(11,12,16,.10)]"
      data-testid="money-hero"
    >
      <div className="flex flex-col gap-0.5">
        <h2 className="text-sm font-bold opacity-90">{t("moneyHero.title")}</h2>
        <p className="text-[34px] font-extrabold leading-tight tracking-tight" data-testid="money-hero-figure">
          {figure}
        </p>
        {profile !== null && !hasIncome ? <p className="text-xs opacity-90">{t("metric.needIncome")}</p> : null}
      </div>
      {value && !unavailable ? (
        <>
          <div
            role="img"
            aria-label={t("moneyHero.barLabel")}
            className="flex h-3 overflow-hidden rounded-full bg-white/25"
            data-testid="money-hero-bar"
          >
            {widths.map((w, i) => (
              <span key={keys[i]} className={SEGMENT_CLASS[keys[i] ?? ""] ?? "bg-edge"} style={{ width: `${w}%` }} />
            ))}
          </div>
          <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-xs">
            {keys.map((key) => (
              <li key={key} className="flex items-center gap-1.5">
                <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-[3px] ${SEGMENT_CLASS[key] ?? "bg-edge"}`} />
                {t(`metric.item.${key in SEGMENT_CLASS ? key : "other"}` as MessageKey)}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <Link to="/app/dompet" className={`${ACTION} self-start`}>
        {t("moneyHero.action")}
      </Link>
    </section>
  );
}
