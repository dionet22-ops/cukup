/**
 * Source_Scope label (polish-v2 task 7.6, Requirements 8.1 to 8.3, 8.9): the geography and period of
 * the price data actually used, shown apart from the profile province. A national average also
 * shows the fallback statement.
 */

import { type MessageKey, periodLabel, translate } from "../i18n";
import type { Lang } from "../lib/format";
import { useLanguage } from "../state/language";
import { useOffline } from "../state/offline";

export const NATIONAL_SCOPE = "nasional";

/** Pure text builder, so tests can check the copy without rendering. */
export function sourceScopeText(lang: Lang, scope: string, period: string): { label: string; fallback: string | null } {
  const month = periodLabel(lang, period);
  if (scope === NATIONAL_SCOPE) {
    return {
      label: translate(lang, "scope.national", { period: month }),
      fallback: translate(lang, "scope.fallback"),
    };
  }
  const key = `province.${scope}` as MessageKey;
  const name = translate(lang, key);
  return { label: translate(lang, "scope.province", { province: name === key ? scope : name, period: month }), fallback: null };
}

export function SourceScope({ scope, period, className = "" }: { scope: string; period: string; className?: string }) {
  const lang = useLanguage();
  const { label, fallback } = sourceScopeText(lang, scope, period);
  // Requirement 13.4: a value served from the cache shows its period and an offline indicator.
  const offline = useOffline();
  return (
    <p className={`text-xs text-ink-soft ${className}`} data-testid="source-scope">
      <span className="font-medium">{label}</span>
      {offline ? (
        <>
          {" "}
          <span data-testid="source-scope-offline">
            {translate(lang, "offline.cachedValue", { period: periodLabel(lang, period) })}
          </span>
        </>
      ) : null}
      {fallback ? (
        <>
          {" "}
          <span data-testid="source-scope-fallback">{fallback}</span>
        </>
      ) : null}
    </p>
  );
}
