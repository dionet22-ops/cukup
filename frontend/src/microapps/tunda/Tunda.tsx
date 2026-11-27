/**
 * "Tunda Dulu": 7-day cooling-off wishlist with prices shown in hours of work
 * (bento-ui task 7.10, Requirements 15.1, 15.2). Hours come from POST /tunda/hours-of-work;
 * the screen only formats what the engine returns.
 */

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { BentoGrid } from "../../components/bento/BentoGrid";
import { Island } from "../../components/bento/Island";
import { Tile } from "../../components/bento/Tile";
import { EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { HoursText, MoneyText } from "../../components/money";
import { useT } from "../../i18n";
import { postHoursOfWork } from "../../lib/api";
import { daysLeft, waitEndDate } from "../../lib/coolingOff";
import { parseDigits } from "../../lib/input";
import { formatDayTitle } from "../../lib/minggu";
import { rupiahFromApi } from "../../lib/money";
import { activeWishlistStore, useActiveProfile, useActiveWishlist } from "../../state/activeSlot";
import { useLanguage } from "../../state/language";
import type { Profile } from "../../state/profile";
import type { WishItem } from "../../state/wishlist";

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
  const [touched, setTouched] = useState(false);

  const lang = useLanguage();
  const rawIncome = profile.income?.low ?? null;
  // Requirement 13.7: a missing or 0 income basis means no hours figure.
  const income = rawIncome !== null && rawIncome > 0 ? rawIncome : null;
  const price = parseDigits(priceText);
  const nameOk = name.trim().length > 0;
  const priceOk = price !== null;

  const hours = useQuery({
    queryKey: ["tunda", "hours", income, profile.workHoursPerMonth, items.map((i) => [i.id, i.price])],
    queryFn: () =>
      postHoursOfWork(
        income as number,
        profile.workHoursPerMonth,
        items.map((i) => ({ id: i.id, price: i.price })),
      ),
    enabled: income !== null && items.length > 0,
    placeholderData: (previous) => previous,
  });

  const hoursById = new Map(hours.data?.data.results.map((r) => [r.id, r.hours]) ?? []);

  const add = () => {
    setTouched(true);
    if (!nameOk || price === null) return;
    const item: WishItem = {
      id: crypto.randomUUID(),
      name: name.trim(),
      price,
      createdAt: new Date().toISOString(),
    };
    activeWishlistStore().update((list) => [...list, item]);
    setName("");
    setPriceText("");
    setTouched(false);
  };

  const remove = (id: string) => activeWishlistStore().update((list) => list.filter((i) => i.id !== id));
  const now = Date.now();

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{t("tunda.title")}</h1>
        <p className="text-sm text-ink-soft">{t("tunda.subtitle")}</p>
        <Island dot>{t("tunda.count", { count: String(items.length) })}</Island>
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

        {items.map((item) => {
          const h = hoursById.get(item.id);
          const left = daysLeft(item.createdAt, now);
          const endDate = waitEndDate(item.createdAt);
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
              {endDate ? (
                <p className="text-sm text-ink-soft" data-testid="tunda-end-date">
                  {t("tunda.endDate", { date: formatDayTitle(endDate, lang) })}
                </p>
              ) : null}
              <p className="text-sm text-ink-soft">
                {left > 0 ? t("tunda.daysLeft", { days: String(left) }) : t("tunda.ready")}
              </p>
              <button
                type="button"
                onClick={() => remove(item.id)}
                aria-label={t("tunda.remove", { name: item.name })}
                className="min-h-11 self-start rounded-xl border border-line px-3 text-sm font-medium"
              >
                ×
              </button>
            </Tile>
          );
        })}
      </BentoGrid>

      {items.length === 0 ? <EmptyState>{t("tunda.empty")}</EmptyState> : null}
      {hours.isPending && income !== null && items.length > 0 ? <Skeleton lines={2} /> : null}
      {hours.isError && !hours.data ? <ErrorState error={hours.error} onRetry={() => hours.refetch()} /> : null}
    </div>
  );
}
