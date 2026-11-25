/** Price provenance badge (Requirement 2.4): icon shape + text, never color alone. */

import type { Badge } from "../lib/schemas";
import { useT } from "../i18n";
import { IconCheck, IconClock, IconPerson, IconTilde } from "./icons";

const ICONS = { official: IconCheck, reference_estimate: IconTilde, yours: IconPerson } as const;

export function SourceBadge({ badge, stale = false }: { badge: Badge; stale?: boolean }) {
  const t = useT();
  const Icon = ICONS[badge];
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span
        className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs text-ink-soft"
        data-badge={badge}
      >
        <Icon width={14} height={14} />
        {t(`badge.${badge}`)}
      </span>
      {stale ? (
        <span
          className="inline-flex items-center gap-1 rounded-full bg-note px-2 py-0.5 text-xs text-ink"
          data-badge="stale"
        >
          <IconClock width={14} height={14} />
          {t("badge.stale")}
        </span>
      ) : null}
    </span>
  );
}
