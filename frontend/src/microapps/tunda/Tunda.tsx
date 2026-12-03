/**
 * "Tunda Dulu": 7-day cooling-off wishlist with prices shown in hours of work
 * (bento-ui task 7.10, Requirements 15.1, 15.2; restyled for buku-resep batch B). Hours come from
 * POST /tunda/hours-of-work; the screen only formats what the engine returns. The progress bar is
 * the elapsed share of the 7 days (layout only).
 */

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { DemoNote, EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { HoursText, MoneyText } from "../../components/money";
import { Card, StatCard } from "../../components/ui";
import { useT } from "../../i18n";
import { OfflineMiss, postHoursOfWork } from "../../lib/api";
import { daysLeft, waitEndDate, waitProgress } from "../../lib/coolingOff";
import { parseDigits } from "../../lib/input";
import { formatDayTitle } from "../../lib/minggu";
import { parseProductLink } from "../../lib/productLink";
import { rupiahFromApi } from "../../lib/money";
import { activeWishlistStore, useActiveProfile, useActiveSlot, useActiveWishlist } from "../../state/activeSlot";
import { useLanguage } from "../../state/language";
import type { Profile } from "../../state/profile";
import {
  type WishItem,
  type WishStatus,
  coolingStart,
  countedSavings,
  drop,
  effectiveStatus,
  markPlanned,
  postpone,
} from "../../state/wishlist";
import { WishDetail } from "./WishDetail";

export function Tunda() {
  const profile = useActiveProfile();
  if (!profile) return null;
  return <TundaFor profile={profile} />;
}

const WAITING: readonly WishStatus[] = ["saved", "cooling", "postponed"];

/** Badge colors per status: sage when it is ready for a decision, amber while waiting. */
const BADGE: Record<WishStatus, string> = {
  saved: "bg-note text-badge-reference-fg",
  cooling: "bg-note text-badge-reference-fg",
  postponed: "bg-note text-badge-reference-fg",
  evaluate: "bg-brand-soft text-green-deep",
  planned: "bg-brand-soft text-green-deep",
  dropped: "bg-page text-ink-soft",
};

const CHOICE =
  "inline-flex min-h-11 items-center justify-center rounded-xl px-2 text-[13px] font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const DARK_INPUT = "mt-1 block min-h-11 w-full rounded-xl bg-white px-3 text-ink";

function TundaFor({ profile }: { profile: Profile }) {
  const t = useT();
  const items = useActiveWishlist();
  const [name, setName] = useState("");
  const [priceText, setPriceText] = useState("");
  const [linkText, setLinkText] = useState("");
  const [touched, setTouched] = useState(false);

  const lang = useLanguage();
  const inDemo = useActiveSlot() === "demo";
  const rawIncome = profile.income?.low ?? null;
  // Requirement 13.7: a missing or 0 income basis means no hours figure.
  const income = rawIncome !== null && rawIncome > 0 ? rawIncome : null;
  const price = parseDigits(priceText);
  const nameOk = name.trim().length > 0;
  const priceOk = price !== null;
  const link = parseProductLink(linkText);
  const linkError = touched && !link.ok ? link.reason : null;

  // "Tidak jadi" wishes are not part of any savings or hours figure; they stay in the list.
  const counted = countedSavings(items);
  const dropped = items.filter((i) => i.status === "dropped");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const lastOpener = useRef<string | null>(null);

  const hours = useQuery({
    queryKey: ["tunda", "hours", income, profile.workHoursPerMonth, counted.map((i) => [i.id, i.price])],
    queryFn: () =>
      postHoursOfWork(
        income as number,
        profile.workHoursPerMonth,
        counted.map((i) => ({ id: i.id, price: i.price })),
      ),
    enabled: income !== null && counted.length > 0,
    placeholderData: (previous) => previous,
  });

  // Give focus back to the button that opened the detail once the list is shown again.
  useEffect(() => {
    if (selectedId === null && lastOpener.current) {
      document.getElementById(`tunda-open-${lastOpener.current}`)?.focus();
      lastOpener.current = null;
    }
  }, [selectedId]);

  // Demo only: a wish with a typed price is not in the bundle (the price is free-form).
  const demoMiss = inDemo && hours.error instanceof OfflineMiss;
  const hoursById = new Map(hours.data?.data.results.map((r) => [r.id, r.hours]) ?? []);

  const add = () => {
    setTouched(true);
    // An invalid link blocks the save and leaves every input value as typed.
    if (!nameOk || price === null || !link.ok) return;
    const item: WishItem = {
      id: crypto.randomUUID(),
      name: name.trim(),
      price,
      createdAt: new Date().toISOString(),
      status: "cooling",
      ...(link.url ? { productLink: link.url } : {}),
    };
    activeWishlistStore().update((list) => [...list, item]);
    setName("");
    setPriceText("");
    setLinkText("");
    setTouched(false);
  };

  const remove = (id: string) => activeWishlistStore().update((list) => list.filter((i) => i.id !== id));
  const now = Date.now();

  const open = (id: string) => {
    lastOpener.current = id;
    setSelectedId(id);
  };
  const act = (change: (list: WishItem[]) => WishItem[]) => activeWishlistStore().update(change);

  /** Hours of work for one wish, as the engine returned it (no arithmetic here). */
  const hoursFor = (item: WishItem) => {
    if (income === null) return <span data-testid="tunda-unavailable">{t("tunda.unavailable")}</span>;
    const h = hoursById.get(item.id);
    if (h) {
      return (
        <>
          <HoursText value={h.hours_rounded} /> {t("tunda.hoursUnit")}
        </>
      );
    }
    if (hours.isLoading) return <span>{t("tunda.detail.hoursLoading")}</span>;
    return <span>{"\u2013"}</span>;
  };

  const selected = selectedId ? items.find((i) => i.id === selectedId) : undefined;
  if (selected) {
    return (
      <div className="space-y-4">
        <h1 className="text-[28px] font-extrabold leading-tight">{t("tunda.title")}</h1>
        <WishDetail
          item={selected}
          now={now}
          hours={hoursFor(selected)}
          onBack={() => setSelectedId(null)}
          onKeep={() => act((list) => markPlanned(list, selected.id))}
          onPostpone={() => act((list) => postpone(list, selected.id))}
          onDrop={() => act((list) => drop(list, selected.id))}
        />
        {hours.isError && !hours.data && income !== null && selected.status !== "dropped" ? (
          demoMiss ? (
            <DemoNote messageKey="tunda.demoNote" testId="tunda-demo-note" />
          ) : (
            <ErrorState error={hours.error} onRetry={() => hours.refetch()} />
          )
        ) : null}
      </div>
    );
  }

  // Counters by effective status (a count of items, not money).
  const statusOf = (item: WishItem) => effectiveStatus(item, now);
  const waitingCount = counted.filter((i) => WAITING.includes(statusOf(i))).length;
  const readyCount = counted.filter((i) => statusOf(i) === "evaluate").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-0.5">
        <h1 className="text-[28px] font-extrabold leading-tight">{t("tunda.title")}</h1>
        <p className="text-sm text-ink-muted">{t("tunda.subtitle")}</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <StatCard testId="tunda-stat-waiting" value={waitingCount} label={t("tunda.stat.waiting")} />
        <StatCard testId="tunda-stat-ready" value={readyCount} label={t("tunda.stat.ready")} tone="sage" />
        <StatCard testId="tunda-stat-dropped" value={dropped.length} label={t("tunda.stat.dropped")} />
      </div>

      {income === null ? (
        <Card tone="note">
          <p className="text-sm">{t("tunda.needsIncome")}</p>
        </Card>
      ) : null}

      {counted.map((item) => {
        const h = hoursById.get(item.id);
        const start = coolingStart(item);
        const left = daysLeft(start, now);
        const endDate = waitEndDate(start);
        const status = statusOf(item);
        const waiting = WAITING.includes(status);
        return (
          <Card key={item.id} className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold">{item.name}</h3>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${BADGE[status]}`}
                data-testid="tunda-status"
              >
                {t(`tunda.status.${status}`)}
              </span>
            </div>
            <MoneyText value={rupiahFromApi(item.price)} className="block text-xl font-extrabold" />
            <p className="text-base font-bold text-brand">
              {income === null ? (
                <span data-testid="tunda-unavailable" className="text-sm font-normal text-ink-muted">
                  {t("tunda.unavailable")}
                </span>
              ) : h ? (
                <>
                  <HoursText value={h.hours_rounded} /> {t("tunda.hoursUnit")}
                </>
              ) : (
                "\u2013"
              )}
            </p>
            {waiting ? (
              <div
                role="progressbar"
                aria-label={t("tunda.progress")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={waitProgress(start, now)}
                className="h-2 rounded-full bg-[#ECECEF]"
              >
                <div className="h-2 rounded-full bg-[#E0A040]" style={{ width: `${waitProgress(start, now)}%` }} />
              </div>
            ) : null}
            {endDate ? (
              <p className="text-[13px] text-ink-muted" data-testid="tunda-end-date">
                {t("tunda.endDate", { date: formatDayTitle(endDate, lang) })}
              </p>
            ) : null}
            <p className="text-[13px] text-ink-muted">
              {left > 0 ? t("tunda.daysLeft", { days: String(left) }) : t("tunda.ready")}
            </p>
            {status === "evaluate" ? (
              <div role="group" aria-label={t("tunda.eval.title")} className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => act((list) => markPlanned(list, item.id))}
                  className={`${CHOICE} bg-brand text-brand-ink`}
                >
                  {t("tunda.eval.keep")}
                </button>
                <button
                  type="button"
                  onClick={() => act((list) => postpone(list, item.id))}
                  className={`${CHOICE} border border-line bg-card`}
                >
                  {t("tunda.eval.postpone")}
                </button>
                <button
                  type="button"
                  onClick={() => act((list) => drop(list, item.id))}
                  className={`${CHOICE} border border-line bg-card`}
                >
                  {t("tunda.eval.drop")}
                </button>
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                id={`tunda-open-${item.id}`}
                onClick={() => open(item.id)}
                aria-label={t("tunda.detail.open", { name: item.name })}
                className="min-h-11 rounded-xl border border-line px-3 text-sm font-medium"
              >
                {t("tunda.detail.view")}
              </button>
              <button
                type="button"
                onClick={() => remove(item.id)}
                aria-label={t("tunda.remove", { name: item.name })}
                className="min-h-11 min-w-11 rounded-xl border border-line px-3 text-sm font-medium"
              >
                ×
              </button>
            </div>
          </Card>
        );
      })}

      <Card tone="dark" title={t("tunda.add")} className="space-y-3">
        <label className="block text-sm font-semibold">
          {t("tunda.name")}
          <input value={name} onChange={(e) => setName(e.target.value)} className={DARK_INPUT} />
        </label>
        {touched && !nameOk ? (
          <p role="alert" aria-live="polite" className="text-sm">
            {t("tunda.nameError")}
          </p>
        ) : null}
        <label className="block text-sm font-semibold">
          {t("tunda.price")}
          <input value={priceText} inputMode="numeric" onChange={(e) => setPriceText(e.target.value)} className={DARK_INPUT} />
        </label>
        {touched && !priceOk ? (
          <p role="alert" aria-live="polite" className="text-sm">
            {t("tunda.priceError")}
          </p>
        ) : null}
        <label className="block text-sm font-semibold">
          {t("tunda.link")}
          <input
            value={linkText}
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setLinkText(e.target.value)}
            aria-invalid={linkError !== null}
            aria-describedby={linkError ? "tunda-link-error" : "tunda-link-hint"}
            className={DARK_INPUT}
          />
        </label>
        <p id="tunda-link-hint" className="text-sm">
          {t("tunda.linkHint")}
        </p>
        {linkError ? (
          <p id="tunda-link-error" data-testid="tunda-link-error" role="alert" aria-live="polite" className="text-sm">
            {t(linkError === "scheme" ? "tunda.linkError.scheme" : "tunda.linkError.invalid")}
          </p>
        ) : null}
        <button type="button" onClick={add} className="min-h-11 rounded-xl bg-white px-5 font-extrabold text-ink">
          {t("tunda.addButton")}
        </button>
      </Card>

      {dropped.length > 0 ? (
        <section aria-labelledby="tunda-dropped-title" className="space-y-2" data-testid="tunda-dropped">
          <h2 id="tunda-dropped-title" className="text-[17px] font-extrabold">
            {t("tunda.droppedTitle")}
          </h2>
          <p className="text-sm text-ink-soft">{t("tunda.note.dropped")}</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {dropped.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2 rounded-2xl bg-card p-3">
                <span>
                  {item.name} <MoneyText value={rupiahFromApi(item.price)} className="text-sm text-ink-soft" />
                </span>
                <button
                  type="button"
                  id={`tunda-open-${item.id}`}
                  onClick={() => open(item.id)}
                  aria-label={t("tunda.detail.open", { name: item.name })}
                  className="min-h-11 rounded-xl border border-line px-3 text-sm font-medium"
                >
                  {t("tunda.detail.view")}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {items.length === 0 ? <EmptyState>{t("tunda.empty")}</EmptyState> : null}
      {hours.isPending && income !== null && counted.length > 0 ? <Skeleton lines={2} /> : null}
      {hours.isError && !hours.data ? (
        demoMiss ? (
          <DemoNote messageKey="tunda.demoNote" testId="tunda-demo-note" />
        ) : (
          <ErrorState error={hours.error} onRetry={() => hours.refetch()} />
        )
      ) : null}
      <p className="text-xs text-ink-muted">{t("tunda.footnote")}</p>
    </div>
  );
}
