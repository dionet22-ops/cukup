/**
 * Detail of one Tunda wish (superapp-v1 task 5.3, Requirements 14.5 to 14.8).
 * The product link is shown as the stored text and opened only by the user, in a new tab.
 * Nothing is fetched from the link and no "verified" mark exists. Hours of work arrive as a
 * ready node: this view does no money or hours math.
 */

import { type ReactNode, useEffect, useRef } from "react";

import { MoneyText } from "../../components/money";
import { useT } from "../../i18n";
import { type MessageKey, translate } from "../../i18n";
import { daysLeft, localDateOf, waitEndDate } from "../../lib/coolingOff";
import type { Lang } from "../../lib/format";
import { useLanguage } from "../../state/language";
import { rupiahFromApi } from "../../lib/money";
import { parseProductLink } from "../../lib/productLink";
import { type WishItem, coolingStart, effectiveStatus } from "../../state/wishlist";

const BUTTON = "min-h-11 rounded-pill border border-line px-5 font-semibold";

/** "2 Nov" / "2 Nov" from "2026-11-02", short month name of the active language. */
function shortDate(iso: string, lang: Lang): string {
  const [, month = "01", day = "1"] = iso.split("-");
  const full = translate(lang, `month.${month}` as MessageKey);
  return `${Number(day)} ${full.slice(0, 3)}`;
}

export function WishDetail({
  item,
  now,
  hours,
  onBack,
  onKeep,
  onPostpone,
  onDrop,
}: {
  item: WishItem;
  now: number;
  hours: ReactNode;
  onBack: () => void;
  onKeep: () => void;
  onPostpone: () => void;
  onDrop: () => void;
}) {
  const t = useT();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [item.id]);

  const status = effectiveStatus(item, now);
  const start = coolingStart(item);
  const left = daysLeft(start, now);
  const lang = useLanguage();
  const savedDate = localDateOf(item.createdAt);
  const endDate = waitEndDate(start);
  // Defensive: a stored link is already normalized, but only an http(s) URL is ever rendered as a link.
  const parsed = item.productLink ? parseProductLink(item.productLink) : null;
  const link = parsed && parsed.ok ? parsed.url : null;

  return (
    <section aria-labelledby="tunda-detail-title" className="space-y-4" data-testid="tunda-detail">
      <button type="button" onClick={onBack} className={BUTTON}>
        {t("tunda.detail.back")}
      </button>

      <h2 id="tunda-detail-title" ref={heading} tabIndex={-1} className="text-xl font-extrabold">
        {item.name}
      </h2>

      <dl className="space-y-3 text-sm">
        <div>
          <dt className="text-ink-soft">{t("tunda.detail.price")}</dt>
          <dd>
            <MoneyText value={rupiahFromApi(item.price)} className="text-lg font-bold" />
          </dd>
        </div>
        <div>
          <dt className="text-ink-soft">{t("tunda.detail.status")}</dt>
          <dd data-testid="tunda-detail-status" data-status={status} className="font-semibold">
            {t(`tunda.status.${status}`)}
          </dd>
        </div>
        {savedDate && endDate ? (
          <div>
            <dd data-testid="tunda-detail-dates">
              {t("tunda.detail.dates", {
                saved: shortDate(savedDate, lang),
                until: shortDate(endDate, lang),
              })}
            </dd>
          </div>
        ) : null}
        {status === "cooling" || status === "saved" || status === "postponed" ? (
          <div>
            <dd data-testid="tunda-detail-days">{t("tunda.daysLeft", { days: String(left) })}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-ink-soft">{t("tunda.detail.hours")}</dt>
          <dd className="text-lg font-bold">{hours}</dd>
        </div>
        <div>
          <dt className="text-ink-soft">{t("tunda.detail.link")}</dt>
          <dd>
            {link ? (
              <>
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="tunda-detail-link"
                  className="inline-flex min-h-11 items-center break-all underline"
                >
                  {link}
                </a>{" "}
                <span className="text-ink-soft">({t("tunda.detail.external")})</span>
              </>
            ) : (
              <span data-testid="tunda-detail-nolink">{t("tunda.detail.noLink")}</span>
            )}
          </dd>
        </div>
      </dl>

      {status === "evaluate" ? (
        <div role="group" aria-label={t("tunda.eval.title")} className="space-y-2">
          <p className="font-semibold">{t("tunda.eval.title")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onKeep} className={BUTTON}>
              {t("tunda.eval.keep")}
            </button>
            <button type="button" onClick={onPostpone} className={BUTTON}>
              {t("tunda.eval.postpone")}
            </button>
            <button type="button" onClick={onDrop} className={BUTTON}>
              {t("tunda.eval.drop")}
            </button>
          </div>
        </div>
      ) : null}

      {status === "planned" || status === "postponed" || status === "dropped" ? (
        <p role="status" data-testid="tunda-detail-note" className="rounded-xl bg-brand-soft p-4">
          {t(`tunda.note.${status}`)}
        </p>
      ) : null}
    </section>
  );
}
