/**
 * Price provenance Badge (dapur-app Requirement 2.4, bento-ui Requirements 5.5 and 13.5):
 * Official, Reference or Yours, with an icon shape plus text, never color alone.
 */

import type { Badge as BadgeSource } from "../lib/schemas";
import { useT } from "../i18n";
import { IconCheck, IconClock, IconPerson, IconTilde } from "./icons";

const ICONS = { official: IconCheck, reference_estimate: IconTilde, yours: IconPerson } as const;

const COLORS = {
  official: "bg-badge-official-bg text-badge-official-fg",
  reference_estimate: "bg-badge-reference-bg text-badge-reference-fg",
  yours: "bg-badge-yours-bg text-badge-yours-fg",
} as const;

export function Badge({ source, stale = false }: { source: BadgeSource; stale?: boolean }) {
  const t = useT();
  const Icon = ICONS[source];
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${COLORS[source]}`}
        data-badge={source}
      >
        <Icon width={14} height={14} />
        {t(`badge.${source}`)}
      </span>
      {stale ? (
        <span
          className="inline-flex items-center gap-1 rounded-full bg-note px-2 py-0.5 text-xs text-ink"
          data-freshness="stale"
        >
          <IconClock width={14} height={14} />
          {t("badge.stale")}
        </span>
      ) : null}
    </span>
  );
}

/** Existing export, kept so current callers keep working. */
export function SourceBadge({ badge, stale = false }: { badge: BadgeSource; stale?: boolean }) {
  return <Badge source={badge} stale={stale} />;
}
