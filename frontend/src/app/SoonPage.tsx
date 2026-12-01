/** Temporary page for a module route that is built in a later task (Soon_Sheet-style note). */

import { Link } from "react-router";

import { type MessageKey, useT } from "../i18n";

export function SoonPage({ titleKey, bodyKey }: { titleKey: MessageKey; bodyKey: MessageKey }) {
  const t = useT();
  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-card p-5" data-testid="soon-page">
      <h1 className="text-xl font-bold">{t(titleKey)}</h1>
      <span className="inline-block self-start rounded-full bg-tile px-2 py-0.5 text-xs font-medium">
        {t("modules.soonBadge")}
      </span>
      <p className="text-sm text-ink-soft">{t(bodyKey)}</p>
      <Link
        to="/app"
        className="flex min-h-11 items-center justify-center self-start rounded-xl bg-brand px-4 text-sm font-semibold text-brand-ink"
      >
        {t("soonPage.back")}
      </Link>
    </section>
  );
}
