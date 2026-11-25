/** Display of engine integers (dapur-app Requirement 2). Formatting only, no arithmetic. */

import { formatBps, formatHours, formatRupiah, type SignMode } from "../lib/format";
import type { Bps, Hours, Rupiah } from "../lib/money";
import { useLanguage } from "../state/language";
import { useT } from "../i18n";
import { IconCog } from "./icons";

export function MoneyText({ value, mode = "plain", className = "" }: { value: Rupiah; mode?: SignMode; className?: string }) {
  return (
    <span className={`tabular whitespace-nowrap ${className}`} data-money="rupiah">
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
