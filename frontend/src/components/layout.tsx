/** Small layout and state components shared by the micro-apps. */

import type { ReactNode } from "react";

import { periodLabel, translate, useT } from "../i18n";
import { MissingPriceApiError, OfflineMiss, ParseError, ValidationApiError } from "../lib/api";
import { useLanguage } from "../state/language";
import { IconCloudOff } from "./icons";

export function Card({
  title,
  action,
  children,
  className = "",
  headingLevel = 2,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <section className={`rounded-2xl border border-line bg-card p-4 shadow-sm ${className}`}>
      {title || action ? (
        <div className="mb-3 flex items-start justify-between gap-2">
          {title ? <Heading className="text-lg font-semibold">{title}</Heading> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  const t = useT();
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">{t("loading")}</span>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-xl bg-line/60" />
      ))}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-brand-soft p-4 text-ink">{children}</p>;
}

/** Error message for a failed request, with retry (Requirement 13). */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const t = useT();
  let message = t("error.generic");
  if (error instanceof OfflineMiss) message = t("error.offline");
  else if (error instanceof ParseError) message = t("error.parse");
  else if (error instanceof ValidationApiError) message = t("error.validation", { msg: error.message });
  else if (error instanceof MissingPriceApiError) message = t("home.unpricedBody", { names: error.commodityIds.join(", ") });
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-xl border border-line bg-note p-4">
      <p className="flex items-center gap-2">
        {error instanceof OfflineMiss ? <IconCloudOff /> : null}
        {message}
      </p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 self-start rounded-xl bg-brand px-4 font-medium text-brand-ink"
        >
          {t("error.retry")}
        </button>
      ) : null}
    </div>
  );
}

/** Small note shown when a failed refetch keeps the last good data on screen. */
export function SavedNote() {
  const t = useT();
  return <p className="text-sm text-ink-soft">{t("error.saved")}</p>;
}

export interface AuditItem {
  label: "now" | "prev";
  snapshotId: string;
  period: string;
  province: string;
}

/** Audit footer with price_snapshot_id, period and province (Requirement 2.5). */
export function AuditFooter({ items }: { items: AuditItem[] }) {
  const lang = useLanguage();
  const t = useT();
  return (
    <footer className="mt-6 border-t border-line pt-3 text-xs text-ink-soft" data-testid="audit-footer">
      <p className="font-medium">{t("audit.title")}</p>
      <ul>
        {items.map((item) => (
          <li key={item.label + item.snapshotId} className="break-all">
            {translate(lang, "audit.line", {
              label: t(item.label === "now" ? "audit.now" : "audit.prev"),
              id: item.snapshotId,
              period: periodLabel(lang, item.period),
              province: item.province,
            })}
          </li>
        ))}
      </ul>
    </footer>
  );
}
