/**
 * "Tambah ke jadwal" bottom sheet (spec buku-resep R6, design `TambahJadwal.dc.html`).
 *
 * Picks a day of the visible week (the demo week in demo mode) and a meal, then writes the dish into
 * the Draft_Schedule with the existing `setSlot` reducer, the same rule as "Pilih menu" in Dapur:
 * a replaced slot keeps its portions, an empty slot gets 1. Nothing is saved: the saved schedule and
 * the Needs_List change only after "Simpan jadwal". The sheet shows no new money: the subtitle is the
 * Engine cost per cook passed in by the detail page.
 */

import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router";

import { useToday } from "../../app/today";
import { type MessageKey, nameOf, translate, useT } from "../../i18n";
import { getRecipes } from "../../lib/api";
import { formatRupiah, type Lang } from "../../lib/format";
import type { Rupiah } from "../../lib/money";
import { weekOf } from "../../lib/week";
import { activeScheduleStore, useActiveSchedule } from "../../state/activeSlot";
import { useLanguage } from "../../state/language";
import { MEALS, type Meal, setSlot, visibleSlots } from "../../state/schedule";

const monthName = (lang: Lang, iso: string) => translate(lang, `month.${iso.slice(5, 7)}` as MessageKey);
const dayNum = (iso: string) => String(Number(iso.slice(8, 10)));

/** "2–8 November 2026", or "30 November – 6 Desember 2026" across months. */
export function weekRange(lang: Lang, days: readonly string[]): string {
  const first = days[0] ?? "";
  const last = days[days.length - 1] ?? first;
  if (first.slice(0, 7) === last.slice(0, 7)) {
    return `${dayNum(first)}\u2013${dayNum(last)} ${monthName(lang, last)} ${last.slice(0, 4)}`;
  }
  return `${dayNum(first)} ${monthName(lang, first)} \u2013 ${dayNum(last)} ${monthName(lang, last)} ${last.slice(0, 4)}`;
}

export function TambahJadwalSheet({
  recipeId,
  dishName,
  costPerCook,
  onClose,
}: {
  recipeId: string;
  dishName: string;
  /** Engine cost per cook at 1x, or null when the Engine estimate is incomplete or not loaded. */
  costPerCook: Rupiah | null;
  onClose: () => void;
}) {
  const t = useT();
  const lang = useLanguage();
  const navigate = useNavigate();
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const { iso: today, demo } = useToday();
  const days = weekOf(today);
  const visible = visibleSlots(useActiveSchedule());
  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  const nameFor = (id: string) => nameOf(lang, recipes.data?.data.recipes.find((r) => r.id === id) ?? { id });

  const slotAt = (date: string, meal: Meal) => visible.find((s) => s.date === date && s.meal === meal);
  const firstEmpty = (date: string): Meal => MEALS.find((m) => !slotAt(date, m)) ?? "pagi";
  const [day, setDay] = useState(today);
  const [meal, setMeal] = useState<Meal>(() => firstEmpty(today));

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "Tab" && panel.current) {
        const items = [...panel.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled])")].filter(
          (el) => !(el instanceof HTMLInputElement && el.type === "radio" && !el.checked),
        );
        const first = items[0];
        const last = items[items.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
    // Focus handling belongs to mount and unmount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const weekdayLong = (iso: string) => t(`weekday.long.${days.indexOf(iso)}` as MessageKey);
  const dayLabel = `${weekdayLong(day)} ${dayNum(day)} ${monthName(lang, day)}`;

  const submit = () => {
    const existing = slotAt(day, meal);
    activeScheduleStore().update((s) =>
      setSlot(s, { date: day, meal, recipeId, portions: existing?.portions ?? 1 }),
    );
    onClose();
    navigate(`/app/dapur?tab=jadwal&day=${day}`);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/45">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[90vh] w-full max-w-[480px] flex-col gap-3.5 overflow-y-auto rounded-t-[28px] bg-card px-4 pt-2.5"
        style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
        data-testid="tambah-jadwal"
      >
        <span aria-hidden="true" className="h-[5px] w-11 self-center rounded-full bg-line" />
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex flex-col gap-0.5">
            <h2 id={titleId} className="text-xl font-bold">
              {t("jadwalSheet.title")}
            </h2>
            <span className="text-sm text-ink-muted" data-testid="tambah-sub">
              {costPerCook !== null
                ? t("jadwalSheet.sub", { dish: dishName, amount: formatRupiah(costPerCook) })
                : t("jadwalSheet.subIncomplete", { dish: dishName })}
            </span>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label={t("jadwalSheet.close")}
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <span aria-hidden="true" className="text-lg">
              {"\u00D7"}
            </span>
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold text-ink-soft" id={`${titleId}-days`}>
            {t(demo ? "jadwalSheet.daysDemo" : "jadwalSheet.days", { range: weekRange(lang, days) })}
          </span>
          <div role="group" aria-labelledby={`${titleId}-days`} className="grid grid-cols-7 gap-1">
            {days.map((iso, i) => (
              <button
                key={iso}
                type="button"
                aria-pressed={iso === day}
                aria-label={`${weekdayLong(iso)} ${dayNum(iso)} ${monthName(lang, iso)} ${iso.slice(0, 4)}`}
                onClick={() => {
                  setDay(iso);
                  setMeal(firstEmpty(iso));
                }}
                data-testid={`tambah-day-${iso}`}
                className={`flex min-h-14 min-w-11 flex-col items-center justify-center gap-0.5 rounded-xl text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  iso === day ? "border-2 border-brand bg-brand text-brand-ink" : "border border-line bg-card"
                }`}
              >
                <span aria-hidden="true">{t(`dapur.wd.${i}` as MessageKey)}</span>
                <b aria-hidden="true" className="text-[15px]">
                  {dayNum(iso)}
                </b>
              </button>
            ))}
          </div>
        </div>

        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 text-sm font-bold text-ink-soft">{t("jadwalSheet.meal", { day: dayLabel })}</legend>
          {MEALS.map((m) => {
            const current = slotAt(day, m);
            const chosen = m === meal;
            return (
              <label
                key={m}
                className={`grid min-h-14 cursor-pointer grid-cols-[24px_minmax(0,1fr)] items-center gap-x-3 rounded-2xl px-3.5 py-2 ${
                  chosen ? "border-2 border-brand bg-brand-soft" : "border border-line"
                }`}
                data-testid={`tambah-meal-${m}`}
              >
                <input
                  type="radio"
                  name={`${titleId}-meal`}
                  value={m}
                  checked={chosen}
                  onChange={() => setMeal(m)}
                  className="row-span-2 h-5 w-5 accent-brand"
                />
                <b className="text-[15px]">{t(`dapur.meal.${m}` as MessageKey)}</b>
                <span className="text-sm text-ink-soft">
                  {current
                    ? t("jadwalSheet.replace", { dish: nameFor(current.recipeId) })
                    : t("jadwalSheet.empty", { dish: dishName })}
                </span>
              </label>
            );
          })}
        </fieldset>

        <p className="m-0 rounded-xl bg-note px-3 py-2.5 text-sm leading-snug">{t("jadwalSheet.note")}</p>

        <button
          type="button"
          onClick={submit}
          className="min-h-14 rounded-[18px] bg-brand text-base font-extrabold text-brand-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t("jadwalSheet.submit")}
        </button>
      </div>
    </div>
  );
}
