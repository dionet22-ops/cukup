/**
 * "Menu hari ini" and the sell card (superapp-v1 Requirements 3.1-3.5).
 * Meals come from the Saved_Schedule when one exists (task 2.9), else from the active plan. Every
 * rupiah figure is an Engine integer; a meal without a complete price shows "Estimasi belum lengkap", never zero.
 */

import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { MoneyText } from "../components/money";
import { type MessageKey, type Translate, nameOf, translate, useT } from "../i18n";
import { getRecipes, postPlan, postScheduleCost } from "../lib/api";
import type { Lang } from "../lib/format";
import { direction } from "../lib/money";
import { useDishRanking } from "../microapps/dapur/BulanIni";
import { useActiveProfile, useActiveSchedule } from "../state/activeSlot";
import { useLanguage } from "../state/language";
import type { Profile } from "../state/profile";
import type { ScheduleSlot } from "../state/schedule";
import { useClock } from "./clock";
import { useToday } from "./today";

const LINK =
  "flex min-h-11 items-center justify-center rounded-xl bg-tile px-3 text-sm font-semibold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

function EmptyState() {
  const t = useT();
  return (
    <div className="flex flex-col gap-2" data-testid="today-empty">
      <p className="text-sm text-ink-soft">{t("beranda.today.empty")}</p>
      <Link to="/app/dapur?tab=jadwal" className={`${LINK} self-start`}>
        {t("beranda.today.emptyAction")}
      </Link>
    </div>
  );
}

const pad2 = (n: number): string => String(n).padStart(2, "0");

/** "Hari demo: Senin, 2 November 2026 (contoh)". The weekday is computed on UTC calendar fields. */
function demoDayLabel(iso: string, t: Translate, lang: Lang): string {
  const [y = 0, m = 1, d = 1] = iso.split("-").map(Number);
  const mondayFirst = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return t("beranda.today.demoDay", {
    weekday: t(`weekday.long.${mondayFirst}` as MessageKey),
    day: String(d),
    month: translate(lang, `month.${pad2(m)}` as MessageKey),
    year: String(y),
  });
}

/** Today's meals from the Saved_Schedule. Cost per cook is the Engine result of `/schedule/cost`. */
function SavedMeals({ profile, saved }: { profile: Profile; saved: readonly ScheduleSlot[] }) {
  const t = useT();
  const lang = useLanguage();
  const { iso: today, demo } = useToday();
  const cost = useQuery({
    queryKey: ["scheduleCost", profile.province, profile.periodNow, profile.adults, profile.children, profile.childFactorPermille, profile.overrides, saved],
    queryFn: () => postScheduleCost(profile, saved),
  });
  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });

  // Errors are thrown so the section boundary shows the section error and the other sections stay usable.
  if (cost.isError) throw cost.error;
  if (!cost.data) return <p role="status" className="text-sm text-ink-soft">{t("beranda.sectionLoading")}</p>;

  // Demo_Slot: the fixed demo day (DEMO_TODAY), whatever the system date is. Personal: the real clock.
  const meals = cost.data.data.slots.filter((s) => s.date === today);
  if (meals.length === 0) return <EmptyState />;

  return (
    <div className="flex flex-col gap-2">
      {demo ? (
        <p className="text-xs font-medium text-ink-soft" data-testid="demo-day-label">
          {demoDayLabel(today, t, lang)}
        </p>
      ) : null}
      {meals.map((m) => {
        const info = recipes.data?.data.recipes.find((r) => r.id === m.recipe_id);
        const name = info ? nameOf(lang, info) : m.recipe_id;
        return (
          <article key={`${m.date}-${m.meal}`} className="flex items-center justify-between gap-2 rounded-xl bg-tile p-3">
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-semibold text-ink">{name}</span>
              <span className="text-xs text-ink-soft">
                {t(`dapur.meal.${m.meal}` as MessageKey)} · {t("beranda.today.portions", { n: String(m.portions), adults: String(profile.adults), children: String(profile.children) })}
              </span>
              <span className="text-sm text-ink-soft">
                {m.complete ? (
                  <>
                    <MoneyText value={m.cost} /> {t("beranda.today.perCook")}
                  </>
                ) : (
                  t("beranda.today.incomplete")
                )}
              </span>
            </div>
            <Link to={`/app/hidangan/${encodeURIComponent(m.recipe_id)}?portions=${m.portions}&slot=${m.date}:${m.meal}`} className={LINK}>
              {t("beranda.today.ingredients")}
            </Link>
          </article>
        );
      })}
    </div>
  );
}

/** The Saved_Schedule when one exists, else the active plan. */
function TodayMeals({ profile }: { profile: Profile }) {
  const schedule = useActiveSchedule();
  return schedule.saved.length > 0 ? <SavedMeals profile={profile} saved={schedule.saved} /> : <PlanMeals profile={profile} />;
}

function PlanMeals({ profile }: { profile: Profile }) {
  const t = useT();
  const lang = useLanguage();
  const clock = useClock();
  const plan = useQuery({
    queryKey: ["plan", profile.province, profile.periodNow, profile.favoriteRecipeIds, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postPlan(profile),
  });
  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  const ranking = useDishRanking(profile);

  // Errors are thrown so the section boundary shows the section error and the other sections stay usable.
  if (plan.isError) throw plan.error;
  if (!plan.data) return <p role="status" className="text-sm text-ink-soft">{t("beranda.sectionLoading")}</p>;

  const slots = plan.data.data.plan.slots;
  if (slots.length === 0) return <EmptyState />;

  // Assumption: the plan repeats every `days` days; today maps to the (date - 1) mod days plan day.
  const days = slots.reduce((max, s) => (s.day > max ? s.day : max), 0) + 1;
  const today = (clock().getDate() - 1) % days;
  const meals = slots.filter((s) => s.day === today).sort((a, b) => a.slot_index - b.slot_index);
  if (meals.length === 0) return <EmptyState />;

  const unpriced = new Set(ranking.data?.data.unpriced.map((u) => u.recipe_id) ?? []);

  return (
    <div className="flex flex-col gap-2">
      {meals.map((m, i) => {
        const info = recipes.data?.data.recipes.find((r) => r.id === m.recipe_id);
        const name = info ? nameOf(lang, info) : m.recipe_id;
        const incomplete = unpriced.has(m.recipe_id) || direction(m.cost) !== "up";
        return (
          <article key={m.slot_index} className="flex items-center justify-between gap-2 rounded-xl bg-tile p-3">
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-semibold text-ink">{name}</span>
              <span className="text-xs text-ink-soft">
                {t("beranda.today.slot", { n: String(i + 1) })} · {t("beranda.today.portions", { n: "1", adults: String(profile.adults), children: String(profile.children) })}
              </span>
              <span className="text-sm text-ink-soft">
                {incomplete ? (
                  t("beranda.today.incomplete")
                ) : (
                  <>
                    <MoneyText value={m.cost} /> {t("beranda.today.perCook")}
                  </>
                )}
              </span>
            </div>
            <Link to={`/app/hidangan/${encodeURIComponent(m.recipe_id)}`} className={LINK}>
              {t("beranda.today.ingredients")}
            </Link>
          </article>
        );
      })}
    </div>
  );
}

export function TodayMenu() {
  const t = useT();
  const profile = useActiveProfile();
  return (
    <section aria-label={t("beranda.today.title")} className="flex flex-col gap-2 rounded-[20px] bg-card p-4">
      <h2 className="text-base font-semibold text-ink">{t("beranda.today.title")}</h2>
      {profile ? <TodayMeals profile={profile} /> : <EmptyState />}
    </section>
  );
}

export function SellCard() {
  const t = useT();
  return (
    <section aria-label={t("beranda.sell.title")} className="flex flex-col gap-2 rounded-[20px] bg-card p-4">
      <h2 className="text-base font-semibold text-ink">{t("beranda.sell.title")}</h2>
      <p className="text-sm text-ink-soft">{t("beranda.sell.text")}</p>
      <Link to="/app/jual" className={`${LINK} self-start`}>
        {t("beranda.sell.action")}
      </Link>
    </section>
  );
}
