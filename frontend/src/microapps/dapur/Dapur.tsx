/**
 * Dapur (`/app/dapur`), superapp-v1 task 2.7, Requirements 6.1-6.10 and 7.1-7.6.
 *
 * Opens on the kitchen budget and the three separate numbers: Anggaran (user input), Estimasi
 * rencana (Engine total of the Saved_Schedule) and Pengeluaran aktual (Engine sum of the recorded
 * purchases). "Sisa anggaran" is shown only with a budget and comes from `POST /budget/remaining`.
 * Every rupiah figure from the Engine is formatted here, never computed. Amounts the user typed
 * are shown as typed. A week is never multiplied by four.
 *
 * Task 2.8 (Requirements 8.1-8.5, 9.1-9.9): the day view renders SlotCards and edits the
 * Draft_Schedule through the `state/schedule.ts` reducers. The three numbers at the top always
 * reflect the Saved_Schedule; only "Simpan jadwal" changes it. While a draft differs from the saved
 * schedule, per-slot estimates and the DraftBar impact come from `/schedule/cost` of the draft
 * (Engine only).
 */

import { useQuery } from "@tanstack/react-query";
import { type FormEvent, type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { useSearchParams } from "react-router";

import { useClock } from "../../app/clock";
import { useToday } from "../../app/today";
import { Card, DemoNote, EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { MoneyText } from "../../components/money";
import { type MessageKey, nameOf, periodLabel, translate, useT } from "../../i18n";
import { getRecipes, OfflineMiss, postBudgetRemaining, postScheduleCost } from "../../lib/api";
import { groupDigits } from "../../lib/format";
import type { ScheduleCostResult } from "../../lib/schemas";
import { addDays, isIsoDate, shiftWeek, weekOf, weekStartOf } from "../../lib/week";
import {
  activeKitchenBudgetStore,
  activePurchasesStore,
  activeScheduleStore,
  useActiveKitchenBudget,
  useActiveProfile,
  useActivePurchases,
  useActiveSchedule,
  useActiveSlot,
} from "../../state/activeSlot";
import { useLanguage } from "../../state/language";
import { parseBudget } from "../../state/kitchenBudget";
import type { Profile } from "../../state/profile";
import { addPurchase, removePurchase } from "../../state/purchases";
import {
  copyWeek,
  discardDraft,
  isDirty,
  MEALS,
  type Meal,
  saveDraft,
  type ScheduleSlot,
  type ScheduleState,
  setPortions,
  setSlot,
  visibleSlots,
} from "../../state/schedule";
import { BulanIni } from "./BulanIni";
import { DapurResep } from "./DapurResep";
import { DishPickerSheet } from "./DishPickerSheet";
import { DraftBar } from "./DraftBar";
import { useNeedsAggregation } from "./NeedsAggregation";
import { SlotCard } from "./SlotCard";

const pad2 = (n: number): string => String(n).padStart(2, "0");

/** Local calendar date of a Date as YYYY-MM-DD. */
const isoOf = (d: Date): string => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** "23 November 2026" from "2026-11-23", in the active language. */
function dateLabel(lang: "id" | "en", iso: string): string {
  const [year = "", month = "", day = ""] = iso.split("-");
  return `${Number(day)} ${translate(lang, `month.${month}` as MessageKey)} ${year}`;
}

/** Whole-rupiah text typed by the user: digits only, dots and spaces allowed as grouping. */
function typedAmount(raw: string): number {
  const cleaned = raw.replace(/[.\s]/g, "");
  return /^\d+$/.test(cleaned) ? Number(cleaned) : Number.NaN;
}

const FIELD =
  "min-h-11 w-full rounded-xl border border-edge bg-card px-3 text-base text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const BUTTON =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-brand px-4 font-semibold text-brand-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const BUTTON_PLAIN =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-edge px-4 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

// --------------------------------------------------------------------------- budget form

function BudgetForm({ defaultDate, onDone }: { defaultDate: string; onDone?: () => void }) {
  const t = useT();
  const current = useActiveKitchenBudget();
  const [amount, setAmount] = useState(current ? String(current.amountRp) : "");
  const [start, setStart] = useState(current?.periodStart ?? defaultDate);
  const [error, setError] = useState<"invalid_amount" | "invalid_date" | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = parseBudget(start, typedAmount(amount));
    if (!result.ok) {
      setError(result.error);
      return; // keep what the user typed
    }
    setError(null);
    activeKitchenBudgetStore().set(result.budget);
    onDone?.();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-3" data-testid="budget-form">
      <div className="space-y-1">
        <label htmlFor="budget-amount" className="text-sm font-medium">
          {t("dapur.budget.amount")}
        </label>
        <input
          id="budget-amount"
          inputMode="numeric"
          autoComplete="off"
          className={FIELD}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-invalid={error === "invalid_amount"}
          aria-describedby={error === "invalid_amount" ? "budget-amount-error" : undefined}
        />
        {error === "invalid_amount" ? (
          <p id="budget-amount-error" role="alert" className="text-sm text-up">
            {t("dapur.budget.errAmount")}
          </p>
        ) : null}
      </div>
      <div className="space-y-1">
        <label htmlFor="budget-start" className="text-sm font-medium">
          {t("dapur.budget.start")}
        </label>
        <input
          id="budget-start"
          type="date"
          className={FIELD}
          value={start}
          onChange={(e) => setStart(e.target.value)}
          aria-invalid={error === "invalid_date"}
          aria-describedby={error === "invalid_date" ? "budget-start-error" : undefined}
        />
        {error === "invalid_date" ? (
          <p id="budget-start-error" role="alert" className="text-sm text-up">
            {t("dapur.budget.errDate")}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={BUTTON}>
          {t("dapur.budget.save")}
        </button>
        {onDone ? (
          <button type="button" className={BUTTON_PLAIN} onClick={onDone}>
            {t("dapur.budget.cancel")}
          </button>
        ) : null}
      </div>
    </form>
  );
}

// --------------------------------------------------------------------------- three numbers

function NumberCell({
  label,
  testId,
  children,
  note,
}: {
  label: string;
  testId: string;
  children: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl bg-tile p-4" data-testid={testId}>
      <p className="text-sm font-semibold text-ink-soft">{label}</p>
      <div className="text-2xl font-extrabold leading-tight">{children}</div>
      {note ? <p className="text-sm text-ink-soft">{note}</p> : null}
    </div>
  );
}

function ThreeNumbers({
  profile,
  saved,
  cost,
}: {
  profile: Profile;
  saved: readonly ScheduleSlot[];
  cost: { isPending: boolean; isError: boolean; error: unknown; data?: ScheduleCostResult; refetch: () => void };
}) {
  const t = useT();
  const lang = useLanguage();
  const budget = useActiveKitchenBudget();
  const purchases = useActivePurchases();
  const [editing, setEditing] = useState(false);
  const clock = useClock();

  // Actual_Spend is the Engine sum of the purchases. Without a budget the request uses budget 0
  // only to obtain that sum; "Sisa anggaran" is not shown in that case.
  const amounts = purchases.map((p) => p.amountRp);
  const remaining = useQuery({
    queryKey: ["budgetRemaining", profile.province, budget?.amountRp ?? null, amounts],
    queryFn: () => postBudgetRemaining(budget?.amountRp ?? 0, amounts),
    enabled: budget !== null || purchases.length > 0,
  });
  const remainingData = remaining.isError ? undefined : remaining.data?.data;
  // Demo only: a typed purchase amount is not in the bundle. One calm note replaces the error boxes.
  // A changed budget with no purchases is a different case and keeps the offline message.
  const demoMiss = useActiveSlot() === "demo" && purchases.length > 0 && remaining.error instanceof OfflineMiss;

  let events = 0;
  let portions = 0;
  for (const s of saved) {
    events += 1;
    portions += s.portions;
  }
  const costData = cost.isError ? undefined : cost.data;

  return (
    <section aria-labelledby="dapur-numbers-title" className="space-y-3" data-testid="dapur-numbers">
      <h2 id="dapur-numbers-title" className="text-lg font-bold">
        {t("dapur.numbers.title")}
      </h2>

      {budget === null ? (
        <Card title={t("dapur.budget.setTitle")} headingLevel={3} className="bg-brand-soft">
          <p className="mb-3 text-sm">{t("dapur.budget.setBody")}</p>
          <BudgetForm defaultDate={`${isoOf(clock()).slice(0, 8)}01`} />
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <NumberCell
          label={t("dapur.numbers.budget")}
          testId="num-budget"
          note={budget ? t("dapur.numbers.budgetNote", { date: dateLabel(lang, budget.periodStart) }) : undefined}
        >
          {budget ? <span className="tabular whitespace-nowrap">Rp {groupDigits(budget.amountRp)}</span> : t("dapur.numbers.budgetNone")}
        </NumberCell>

        <NumberCell
          label={t("dapur.numbers.plan")}
          testId="num-plan"
          note={
            saved.length > 0
              ? t("dapur.numbers.planNote", { events: String(events), portions: String(portions) })
              : t("dapur.numbers.planNone")
          }
        >
          {saved.length === 0 ? (
            <span className="text-base font-semibold">{t("dapur.numbers.planNone")}</span>
          ) : cost.isPending ? (
            <Skeleton lines={1} />
          ) : cost.isError ? (
            <ErrorState error={cost.error} onRetry={cost.refetch} />
          ) : costData ? (
            <>
              <MoneyText value={costData.total} />
              {costData.complete ? null : (
                <span className="block text-sm font-semibold text-ink-soft">{t("dapur.numbers.incomplete")}</span>
              )}
            </>
          ) : null}
        </NumberCell>

        <NumberCell
          label={t("dapur.numbers.actual")}
          testId="num-actual"
          note={purchases.length > 0 ? t("dapur.numbers.actualNote", { count: String(purchases.length) }) : undefined}
        >
          {purchases.length === 0 ? (
            <span className="text-base font-semibold">{t("dapur.numbers.actualNone")}</span>
          ) : remaining.isPending ? (
            <Skeleton lines={1} />
          ) : remaining.isError ? (
            demoMiss ? (
              <span className="text-base font-semibold">{"\u2013"}</span>
            ) : (
              <ErrorState error={remaining.error} onRetry={() => void remaining.refetch()} />
            )
          ) : remainingData ? (
            <MoneyText value={remainingData.actual_spend} />
          ) : null}
        </NumberCell>

        {budget ? (
          <NumberCell label={t("dapur.numbers.remaining")} testId="num-remaining" note={t("dapur.numbers.remainingNote")}>
            {remaining.isPending ? (
              <Skeleton lines={1} />
            ) : remaining.isError ? (
              demoMiss ? (
                <span className="text-base font-semibold">{"\u2013"}</span>
              ) : (
                <ErrorState error={remaining.error} onRetry={() => void remaining.refetch()} />
              )
            ) : remainingData ? (
              <MoneyText value={remainingData.remaining} />
            ) : null}
          </NumberCell>
        ) : null}
      </div>

      {demoMiss ? <DemoNote messageKey="dapur.purchase.demoNote" testId="dapur-demo-note" /> : null}

      <p className="text-xs text-ink-soft">{t("dapur.numbers.scopeNote")}</p>

      {budget ? (
        editing ? (
          <Card headingLevel={3}>
            <BudgetForm defaultDate={budget.periodStart} onDone={() => setEditing(false)} />
          </Card>
        ) : (
          <button type="button" className={BUTTON_PLAIN} onClick={() => setEditing(true)}>
            {t("dapur.budget.edit")}
          </button>
        )
      ) : null}
    </section>
  );
}

// --------------------------------------------------------------------------- purchases

function PurchaseSection({ today }: { today: string }) {
  const t = useT();
  const lang = useLanguage();
  const purchases = useActivePurchases();
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<"invalid_amount" | "invalid_date" | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const id = `${Date.now().toString(36)}-${purchases.length}`;
    const result = addPurchase(purchases, { id, date, amountRp: typedAmount(amount) });
    if (!result.ok) {
      setError(result.error === "invalid_date" ? "invalid_date" : "invalid_amount");
      return;
    }
    setError(null);
    activePurchasesStore().set(result.purchases);
    setAmount("");
  };

  return (
    <Card title={t("dapur.purchase.title")} headingLevel={2}>
      <form onSubmit={submit} noValidate className="space-y-3" data-testid="purchase-form">
        <div className="space-y-1">
          <label htmlFor="purchase-date" className="text-sm font-medium">
            {t("dapur.purchase.date")}
          </label>
          <input
            id="purchase-date"
            type="date"
            className={FIELD}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-invalid={error === "invalid_date"}
          />
          {error === "invalid_date" ? (
            <p role="alert" className="text-sm text-up">
              {t("dapur.purchase.errDate")}
            </p>
          ) : null}
        </div>
        <div className="space-y-1">
          <label htmlFor="purchase-amount" className="text-sm font-medium">
            {t("dapur.purchase.amount")}
          </label>
          <input
            id="purchase-amount"
            inputMode="numeric"
            autoComplete="off"
            className={FIELD}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={error === "invalid_amount"}
          />
          {error === "invalid_amount" ? (
            <p role="alert" className="text-sm text-up">
              {t("dapur.purchase.errAmount")}
            </p>
          ) : null}
        </div>
        <button type="submit" className={BUTTON}>
          {t("dapur.purchase.add")}
        </button>
        <p className="text-xs text-ink-soft">{t("dapur.purchase.stored")}</p>
      </form>

      {purchases.length > 0 ? (
        <div className="mt-4">
          <h3 className="mb-1 text-sm font-semibold">{t("dapur.purchase.list")}</h3>
          <ul className="divide-y divide-line" data-testid="purchase-list">
            {purchases.map((p) => (
              <li key={p.id} className="flex min-h-11 items-center justify-between gap-2 py-1">
                <span className="text-sm">{dateLabel(lang, p.date)}</span>
                <span className="tabular whitespace-nowrap font-semibold">Rp {groupDigits(p.amountRp)}</span>
                <button
                  type="button"
                  className={BUTTON_PLAIN}
                  aria-label={t("dapur.purchase.remove", { date: dateLabel(lang, p.date) })}
                  onClick={() => activePurchasesStore().set(removePurchase(purchases, p.id))}
                >
                  <span aria-hidden="true">{"\u00D7"}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}

// --------------------------------------------------------------------------- calendar

const weekdayKey = (index: number): MessageKey => `dapur.wd.${index}` as MessageKey;

function WeekCalendar({
  selected,
  today,
  withMenu,
  onSelect,
}: {
  selected: string;
  today: string;
  withMenu: ReadonlySet<string>;
  onSelect: (iso: string) => void;
}) {
  const t = useT();
  const lang = useLanguage();
  const days = weekOf(selected);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [showMonth, setShowMonth] = useState(false);

  const move = (iso: string) => {
    onSelect(iso);
    refs.current[iso]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const first = days[0] ?? selected;
    const last = days[6] ?? selected;
    const target =
      event.key === "ArrowRight"
        ? days[index + 1]
        : event.key === "ArrowLeft"
          ? days[index - 1]
          : event.key === "Home"
            ? first
            : event.key === "End"
              ? last
              : undefined;
    if (target) {
      event.preventDefault();
      move(target);
    }
  };

  return (
    <section aria-label={t("dapur.cal.label")} className="space-y-2" data-testid="week-calendar">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className={BUTTON_PLAIN}
          aria-label={t("dapur.cal.prev")}
          onClick={() => onSelect(shiftWeek(selected, -1))}
        >
          <span aria-hidden="true">{"\u2039"}</span>
        </button>
        <p className="text-center font-semibold" data-testid="calendar-month">
          {periodLabel(lang, selected.slice(0, 7))}
        </p>
        <button
          type="button"
          className={BUTTON_PLAIN}
          aria-label={t("dapur.cal.next")}
          onClick={() => onSelect(shiftWeek(selected, 1))}
        >
          <span aria-hidden="true">{"\u203A"}</span>
        </button>
      </div>

      <div role="tablist" aria-label={t("dapur.cal.label")} className="grid grid-cols-7 gap-1">
        {days.map((iso, index) => {
          const isSelected = iso === selected;
          const isToday = iso === today;
          return (
            <button
              key={iso}
              ref={(el) => {
                refs.current[iso] = el;
              }}
              type="button"
              role="tab"
              id={`day-${iso}`}
              aria-selected={isSelected}
              aria-current={isToday ? "date" : undefined}
              aria-label={`${t(weekdayKey(index))} ${dateLabel(lang, iso)}${isToday ? `, ${t("dapur.cal.today")}` : ""}${withMenu.has(iso) ? `, ${t("dapur.cal.hasMenu")}` : ""}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onSelect(iso)}
              onKeyDown={(e) => onKeyDown(e, index)}
              className={`flex min-h-14 min-w-11 flex-col items-center justify-center rounded-xl border text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
                isSelected ? "border-brand bg-brand font-bold text-brand-ink" : "border-line bg-card"
              }`}
            >
              <span>{t(weekdayKey(index))}</span>
              <span className="text-base font-semibold">{Number(iso.slice(8))}</span>
              <span aria-hidden="true" className={`text-xs leading-none ${withMenu.has(iso) ? "" : "invisible"}`}>
                {"\u2022"}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className={BUTTON_PLAIN}
        aria-expanded={showMonth}
        aria-controls="dapur-month-grid"
        onClick={() => setShowMonth((v) => !v)}
      >
        {showMonth ? t("dapur.cal.hideMonth") : t("dapur.cal.showMonth")}
      </button>
      {showMonth ? (
        <MonthGrid selected={selected} today={today} withMenu={withMenu} onSelect={onSelect} />
      ) : null}
    </section>
  );
}

/** Month overview: rows are weeks, Monday to Sunday. Taps select a day (the week strip follows). */
function MonthGrid({
  selected,
  today,
  withMenu,
  onSelect,
}: {
  selected: string;
  today: string;
  withMenu: ReadonlySet<string>;
  onSelect: (iso: string) => void;
}) {
  const t = useT();
  const lang = useLanguage();
  const ym = selected.slice(0, 7);
  const weeks: string[][] = [];
  let start = weekStartOf(`${ym}-01`);
  while (weeks.length < 6 && start.slice(0, 7) <= ym) {
    weeks.push(weekOf(start));
    start = addDays(start, 7);
  }
  return (
    <div id="dapur-month-grid" role="group" aria-label={t("dapur.cal.monthGrid", { month: periodLabel(lang, ym) })} data-testid="month-grid">
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-ink-soft" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <span key={i}>{t(weekdayKey(i))}</span>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]} className="mt-1 grid grid-cols-7 gap-1">
          {week.map((iso) => {
            const inMonth = iso.slice(0, 7) === ym;
            return (
              <button
                key={iso}
                type="button"
                aria-pressed={iso === selected}
                aria-label={`${dateLabel(lang, iso)}${iso === today ? `, ${t("dapur.cal.today")}` : ""}${withMenu.has(iso) ? `, ${t("dapur.cal.hasMenu")}` : ""}`}
                onClick={() => onSelect(iso)}
                className={`min-h-11 min-w-11 rounded-lg text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  iso === selected ? "bg-brand font-bold text-brand-ink" : inMonth ? "bg-card" : "bg-transparent text-ink-soft"
                }`}
              >
                {Number(iso.slice(8))}
                {withMenu.has(iso) ? <span aria-hidden="true">{"\u2022"}</span> : null}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// --------------------------------------------------------------------------- day view and slots

/** Display name of a recipe id in the active language, or undefined while recipes load. */
function useDishNames(): (recipeId: string) => string | undefined {
  const lang = useLanguage();
  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  return (recipeId) => {
    const r = recipes.data?.data.recipes.find((x) => x.id === recipeId);
    return r ? nameOf(lang, r) : undefined;
  };
}

function DayView({
  selected,
  visible,
  cost,
  costPending,
}: {
  selected: string;
  /** Draft slots when a draft exists, else the Saved_Schedule. */
  visible: readonly ScheduleSlot[];
  cost: ScheduleCostResult | undefined;
  costPending: boolean;
}) {
  const t = useT();
  const lang = useLanguage();
  const nameFor = useDishNames();
  const weekDates = weekOf(selected);
  const weekHasMenu = visible.some((s) => weekDates.includes(s.date));
  const weekdayIndex = weekDates.indexOf(selected);
  const label = `${t(weekdayKey(weekdayIndex))}, ${dateLabel(lang, selected)}`;
  const [picking, setPicking] = useState<Meal | null>(null);
  const [copyEmpty, setCopyEmpty] = useState(false);

  // Every edit goes to the Draft_Schedule of the active slot (Requirement 9.1, 9.2).
  const update = (fn: (s: ScheduleState) => ScheduleState) => activeScheduleStore().update(fn);

  const choose = (meal: Meal, recipeId: string) => {
    const existing = visible.find((s) => s.date === selected && s.meal === meal);
    update((s) => setSlot(s, { date: selected, meal, recipeId, portions: existing?.portions ?? 1 }));
    setPicking(null);
  };

  const copyLast = () => {
    const before = activeScheduleStore().get();
    const after = copyWeek(before, shiftWeek(selected, -1), selected);
    setCopyEmpty(after === before);
    if (after !== before) activeScheduleStore().set(after);
  };

  const firstEmpty = MEALS.find((m) => !visible.some((s) => s.date === selected && s.meal === m)) ?? MEALS[0];
  const pickingSlot = picking ? visible.find((s) => s.date === selected && s.meal === picking) : undefined;

  return (
    <section aria-labelledby="dapur-day-title" className="space-y-2" data-testid="day-view">
      <h2 id="dapur-day-title" className="text-lg font-bold">
        {t("dapur.day.title", { label })}
      </h2>
      {weekHasMenu ? null : <EmptyState>{t("dapur.week.empty")}</EmptyState>}
      <div className="flex flex-wrap gap-2">
        {weekHasMenu ? null : (
          <button type="button" className={BUTTON} onClick={() => setPicking(firstEmpty)}>
            {t("dapur.slot.pick")}
          </button>
        )}
        <button type="button" className={BUTTON_PLAIN} onClick={copyLast}>
          {t("dapur.copy.last")}
        </button>
      </div>
      {copyEmpty ? (
        <p role="status" className="text-sm text-ink-soft">
          {t("dapur.copy.none")}
        </p>
      ) : null}
      <ul className="space-y-2">
        {MEALS.map((meal) => {
          const slot = visible.find((s) => s.date === selected && s.meal === meal);
          return (
            <SlotCard
              key={meal}
              date={selected}
              meal={meal}
              slot={slot}
              cost={cost?.slots.find((c) => c.date === selected && c.meal === meal)}
              costPending={costPending}
              dishName={slot ? nameFor(slot.recipeId) : undefined}
              onPick={() => setPicking(meal)}
              onPortions={(n) => update((s) => setPortions(s, selected, meal, n))}
            />
          );
        })}
      </ul>
      {picking ? (
        <DishPickerSheet
          title={t("dapur.picker.title", { label: `${t(`dapur.meal.${picking}` as MessageKey)}, ${label}` })}
          currentRecipeId={pickingSlot?.recipeId}
          onPick={(id) => choose(picking, id)}
          onClose={() => setPicking(null)}
        />
      ) : null}
    </section>
  );
}

// --------------------------------------------------------------------------- screen

const TABS = ["resep", "jadwal", "harga"] as const;
type Tab = (typeof TABS)[number];

/** `?tab=` value, Resep when missing or unknown (spec buku-resep R3.1). */
function tabFromParam(raw: string | null): Tab {
  return (TABS as readonly string[]).includes(raw ?? "") ? (raw as Tab) : "resep";
}

export function Dapur() {
  const profile = useActiveProfile();
  if (!profile) return null;
  return <DapurFor profile={profile} />;
}

function DapurFor({ profile }: { profile: Profile }) {
  const t = useT();
  const clock = useClock();
  const { iso: today, demo } = useToday();
  const lang = useLanguage();
  const schedule = useActiveSchedule();
  const saved = schedule.saved;
  const [params, setParams] = useSearchParams();
  const tab = tabFromParam(params.get("tab"));
  const dayParam = params.get("day");
  // `?day=` (from "Tambah ke jadwal") opens Jadwal on that day.
  const [selected, setSelected] = useState(dayParam && isIsoDate(dayParam) ? dayParam : today);
  const setTab = (next: Tab) => {
    const copy = new URLSearchParams(params);
    copy.set("tab", next);
    copy.delete("day");
    setParams(copy, { replace: true });
  };

  const costQuery = useQuery({
    queryKey: ["scheduleCost", profile.province, profile.periodNow, profile.adults, profile.children, profile.childFactorPermille, profile.overrides, saved],
    queryFn: () => postScheduleCost(profile, saved),
    enabled: saved.length > 0,
  });

  const pick = (iso: string) => {
    if (isIsoDate(iso)) setSelected(iso);
  };
  const visible = visibleSlots(schedule);
  const dirty = isDirty(schedule);
  const draftSlots = schedule.draft ?? [];
  // Engine impact of the draft: draft cost with the saved schedule as `compare_to`.
  const draftQuery = useQuery({
    queryKey: ["scheduleDraftImpact", profile.province, profile.periodNow, profile.adults, profile.children, profile.childFactorPermille, profile.overrides, draftSlots, saved],
    queryFn: () => postScheduleCost(profile, draftSlots, saved),
    enabled: dirty,
  });
  const nameFor = useDishNames();
  const withMenu = new Set(visible.map((s) => s.date));
  const slotCostData = dirty ? draftQuery.data?.data : costQuery.data?.data;
  const slotCostFailed = dirty ? draftQuery.isError : costQuery.isError;
  const cost = slotCostFailed ? undefined : slotCostData;
  const costPending = dirty ? draftQuery.isPending : saved.length > 0 && costQuery.isPending;

  const needs = useNeedsAggregation(profile);
  const saveSchedule = () => {
    activeScheduleStore().update((s) => saveDraft(s, clock().toISOString()));
    // The Needs_List is built from the schedule that was just saved, never from a draft.
    needs.run();
  };
  const discard = () => activeScheduleStore().update(discardDraft);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("dapur.title")}</h1>

      <div role="tablist" aria-label={t("dapur.tabs.label")} className="grid grid-cols-3 gap-1 rounded-2xl bg-[#E8E7E3] p-1">
        {TABS.map((id, i) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`dapur-tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`dapur-panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => {
              const next = e.key === "ArrowRight" ? TABS[(i + 1) % 3] : e.key === "ArrowLeft" ? TABS[(i + 2) % 3] : undefined;
              if (next) {
                e.preventDefault();
                setTab(next);
                document.getElementById(`dapur-tab-${next}`)?.focus();
              }
            }}
            className={`min-h-11 rounded-xl px-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
              tab === id ? "bg-brand font-bold text-brand-ink" : "font-semibold text-ink-soft"
            }`}
          >
            {t(`dapur.tab.${id}` as MessageKey)}
          </button>
        ))}
      </div>

      {tab === "resep" ? (
        <div id="dapur-panel-resep" role="tabpanel" aria-labelledby="dapur-tab-resep">
          <DapurResep profile={profile} />
        </div>
      ) : tab === "jadwal" ? (
        <div id="dapur-panel-jadwal" role="tabpanel" aria-labelledby="dapur-tab-jadwal" className="space-y-4">
          <ThreeNumbers
            profile={profile}
            saved={saved}
            cost={{
              isPending: saved.length > 0 && costQuery.isPending,
              isError: costQuery.isError,
              error: costQuery.error,
              data: costQuery.data?.data,
              refetch: () => void costQuery.refetch(),
            }}
          />
          {demo ? (
            <p className="text-xs font-medium text-ink-soft" data-testid="dapur-demo-day">
              {t("dapur.demoDay", { date: dateLabel(lang, today) })}
            </p>
          ) : null}
          <WeekCalendar selected={selected} today={today} withMenu={withMenu} onSelect={pick} />
          <DayView selected={selected} visible={visible} cost={cost} costPending={costPending} />
          {dirty ? (
            <DraftBar
              impact={{
                isPending: draftQuery.isPending,
                isError: draftQuery.isError,
                error: draftQuery.error,
                data: draftQuery.data?.data,
                refetch: () => void draftQuery.refetch(),
              }}
              dishName={(id) => nameFor(id) ?? id}
              onSave={saveSchedule}
              onDiscard={discard}
            />
          ) : null}
          {needs.panel}
          <PurchaseSection today={today} />
        </div>
      ) : (
        <div id="dapur-panel-harga" role="tabpanel" aria-labelledby="dapur-tab-harga">
          <BulanIni />
        </div>
      )}
    </div>
  );
}
