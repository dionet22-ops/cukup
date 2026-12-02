/**
 * "Tunda Dulu": 7-day cooling-off wishlist with prices shown in hours of work
 * (bento-ui task 7.10, Requirements 15.1, 15.2). Hours come from POST /tunda/hours-of-work;
 * the screen only formats what the engine returns.
 */

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { BentoGrid } from "../../components/bento/BentoGrid";
import { Island } from "../../components/bento/Island";
import { Tile } from "../../components/bento/Tile";
import { DemoNote, EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { HoursText, MoneyText } from "../../components/money";
import { useT } from "../../i18n";
import { OfflineMiss, postHoursOfWork } from "../../lib/api";
import { daysLeft, waitEndDate } from "../../lib/coolingOff";
import { parseDigits } from "../../lib/input";
import { formatDayTitle } from "../../lib/minggu";
import { parseProductLink } from "../../lib/productLink";
import { rupiahFromApi } from "../../lib/money";
import { activeWishlistStore, useActiveProfile, useActiveSlot, useActiveWishlist } from "../../state/activeSlot";
import { useLanguage } from "../../state/language";
import type { Profile } from "../../state/profile";
import {
  type WishItem,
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
        <h1 className="text-2xl font-bold">{t("tunda.title")}</h1>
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

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{t("tunda.title")}</h1>
        <p className="text-sm text-ink-soft">{t("tunda.subtitle")}</p>
        <Island dot>{t("tunda.count", { count: String(counted.length) })}</Island>
      </div>

      <BentoGrid>
        <Tile variant="colored" color="graphite" span={4} as="form" className="space-y-3">
          <h2 className="text-lg font-extrabold">{t("tunda.add")}</h2>
          <label className="block text-sm font-semibold">
            {t("tunda.name")}
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block min-h-11 w-full rounded-xl bg-white px-3 text-ink"
            />
          </label>
          {touched && !nameOk ? (
            <p role="alert" aria-live="polite" className="text-sm">
              {t("tunda.nameError")}
            </p>
          ) : null}
          <label className="block text-sm font-semibold">
            {t("tunda.price")}
            <input
              value={priceText}
              inputMode="numeric"
              onChange={(e) => setPriceText(e.target.value)}
              className="mt-1 block min-h-11 w-full rounded-xl bg-white px-3 text-ink"
            />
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
              className="mt-1 block min-h-11 w-full rounded-xl bg-white px-3 text-ink"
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
          <button
            type="button"
            onClick={add}
            className="min-h-11 rounded-pill bg-white px-5 font-semibold text-ink"
          >
            {t("tunda.addButton")}
          </button>
        </Tile>

        {income === null ? (
          <Tile span={4}>
            <p className="text-sm text-ink-soft">{t("tunda.needsIncome")}</p>
          </Tile>
        ) : null}

        {counted.map((item) => {
          const h = hoursById.get(item.id);
          const left = daysLeft(coolingStart(item), now);
          const endDate = waitEndDate(coolingStart(item));
          const status = effectiveStatus(item, now);
          return (
            <Tile key={item.id} span={2} className="flex flex-col justify-between gap-2">
              <div>
                <h3 className="font-extrabold">{item.name}</h3>
                <MoneyText value={rupiahFromApi(item.price)} className="text-sm text-ink-soft" />
              </div>
              <p className="text-2xl font-extrabold">
                {income === null ? (
                  <span data-testid="tunda-unavailable">{t("tunda.unavailable")}</span>
                ) : h ? (
                  <>
                    <HoursText value={h.hours_rounded} /> {t("tunda.hoursUnit")}
                  </>
                ) : (
                  "\u2013"
                )}
              </p>
              <p className="text-sm font-semibold" data-testid="tunda-status">
                {t(`tunda.status.${status}`)}
              </p>
              {endDate ? (
                <p className="text-sm text-ink-soft" data-testid="tunda-end-date">
                  {t("tunda.endDate", { date: formatDayTitle(endDate, lang) })}
                </p>
              ) : null}
              <p className="text-sm text-ink-soft">
                {left > 0 ? t("tunda.daysLeft", { days: String(left) }) : t("tunda.ready")}
              </p>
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
            </Tile>
          );
        })}
      </BentoGrid>

      {dropped.length > 0 ? (
        <section aria-labelledby="tunda-dropped-title" className="space-y-2" data-testid="tunda-dropped">
          <h2 id="tunda-dropped-title" className="text-lg font-extrabold">
            {t("tunda.droppedTitle")}
          </h2>
          <p className="text-sm text-ink-soft">{t("tunda.note.dropped")}</p>
          <ul className="space-y-2">
            {dropped.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-line p-3">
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
    </div>
  );
}
