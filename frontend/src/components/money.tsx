/** Display of engine integers (dapur-app Requirement 2). Formatting only, no arithmetic. */

import { formatBps, formatBpsWhole, formatHours, formatRupiah, type SignMode } from "../lib/format";
import { direction, type Bps, type Hours, type Rupiah } from "../lib/money";
import { useLanguage } from "../state/language";
import { useT } from "../i18n";
import { IconCog } from "./icons";

export function MoneyText({ value, mode = "plain", className = "" }: { value: Rupiah; mode?: SignMode; className?: string }) {
  return (
    <span
      className={`tabular shrink-0 whitespace-nowrap overflow-visible text-clip ${className}`}
      data-money="rupiah"
    >
      {formatRupiah(value, mode)}
    </span>
  );
}

export function PercentText({ value, mode = "plain", className = "" }: { value: Bps; mode?: SignMode; className?: string }) {
  const lang = useLanguage();
  return (
    <span className={`tabular whitespace-nowrap ${className}`} data-money="bps">
      {formatBps(value, lang, mode)}
    </span>
  );
}

/**
 * Direction-carrying value (bento-ui Requirements 5.6, 5.8, 17.2): arrow, explicit sign and value,
 * so direction never rests on color alone. Zero renders an en dash with no sign.
 */
export function DeltaText({
  value,
  kind,
  className = "",
}: {
  value: Rupiah | Bps;
  kind: "rupiah" | "percent" | "percent-exact";
  className?: string;
}) {
  const lang = useLanguage();
  const dir = direction(value);
  if (dir === "flat") {
    return (
      <span className={`tabular whitespace-nowrap ${className}`} data-direction="flat">
        {"\u2013"}
      </span>
    );
  }
  const arrow = dir === "up" ? "\u25B2" : "\u25BC";
  const body =
    kind === "rupiah"
      ? formatRupiah(value as Rupiah, "signed")
      : kind === "percent"
        ? formatBpsWhole(value as Bps, "signed")
        : formatBps(value as Bps, lang, "signed");
  return (
    <span className={`tabular whitespace-nowrap ${className}`} data-direction={dir}>
      <span aria-hidden="true">{arrow}</span> {body}
    </span>
  );
}

/**
 * Compact Engine change "▲ Rp 850" / "▼ Rp 82" (buku-resep). Arrow plus magnitude; the arrow
 * carries the direction in text (with an sr-only word), so color is never the only cue.
 * Zero renders an en dash.
 */
export function DeltaChip({ value, className = "" }: { value: Rupiah; className?: string }) {
  const t = useT();
  const dir = direction(value);
  if (dir === "flat") {
    return (
      <span className={`tabular whitespace-nowrap font-bold ${className}`} data-direction="flat">
        {"\u2013"}
      </span>
    );
  }
  return (
    <span
      className={`tabular whitespace-nowrap font-bold ${dir === "up" ? "text-up" : "text-down"} ${className}`}
      data-direction={dir}
    >
      <span aria-hidden="true">{dir === "up" ? "\u25B2" : "\u25BC"}</span>
      <span className="sr-only">{t(dir === "up" ? "home.up" : "home.down")}</span> {formatRupiah(value, "magnitude")}
    </span>
  );
}

export function HoursText({ value, className = "" }: { value: Hours; className?: string }) {
  return (
    <span className={`tabular ${className}`} data-money="hours">
      {formatHours(value)}
    </span>
  );
}

/** "computed by engine" label shown with money values (Requirement 2.3). */
export function EngineLabel({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-line bg-card px-2 py-0.5 text-xs text-ink-soft ${className}`}
      title={t("engine.title")}
    >
      <IconCog width={14} height={14} />
      {t("engine.label")}
    </span>
  );
}
