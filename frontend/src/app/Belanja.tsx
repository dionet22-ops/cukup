/**
 * superapp-v1 task 6.1 (R15): the closed Belanja page.
 * Static explainer and one link to the needs list. No query, no network call, no product, price or cart.
 */

import { Link } from "react-router";

import { useT } from "../i18n";

export function Belanja() {
  const t = useT();
  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-card p-5" data-testid="belanja-page">
      <h1 className="text-xl font-bold">{t("modules.belanja")}</h1>
      <span className="inline-block self-start rounded-full bg-tile px-2 py-0.5 text-xs font-medium">
        {t("modules.soonBadge")}
      </span>
      <p className="text-sm text-ink-soft">{t("belanja.body")}</p>
      <p className="text-sm text-ink-soft">{t("belanja.note")}</p>
      <Link
        to="/app/daftar"
        className="flex min-h-11 items-center justify-center self-start rounded-xl bg-brand px-4 text-sm font-semibold text-brand-ink"
      >
        {t("belanja.openList")}
      </Link>
    </section>
  );
}
