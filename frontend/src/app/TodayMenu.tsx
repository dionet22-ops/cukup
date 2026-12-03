/**
 * "Menu hari ini" and the sell card (superapp-v1 Requirements 3.1-3.5, buku-resep batch B).
 * Meals come from `useTodayMeals`: the Saved_Schedule when one exists (task 2.9), else the active
 * plan. Every rupiah figure is an Engine integer; a meal without a complete price shows
 * "Estimasi belum lengkap", never zero.
 */

import { Link } from "react-router";

import { DishImage } from "../components/DishImage";
import { MoneyText } from "../components/money";
import { Card } from "../components/ui";
import { type MessageKey, type Translate, translate, useT } from "../i18n";
import type { Lang } from "../lib/format";
import { useActiveProfile } from "../state/activeSlot";
import { useLanguage } from "../state/language";
import type { Profile } from "../state/profile";
import { useTodayMeals } from "./todayMeals";

const LINK =
  "flex min-h-11 items-center justify-center rounded-xl bg-page px-3 text-sm font-bold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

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

function TodayMeals({ profile }: { profile: Profile }) {
  const t = useT();
  const lang = useLanguage();
  const today = useTodayMeals(profile);

  // Errors are thrown so the section boundary shows the section error and the other sections stay usable.
  if (today.status === "error") throw today.error;
  if (today.status === "loading") return <p role="status" className="text-sm text-ink-soft">{t("beranda.sectionLoading")}</p>;
  if (today.status === "empty") return <EmptyState />;

  return (
    <div className="flex flex-col gap-2.5">
      {today.demo ? (
        <p className="text-xs font-medium text-ink-soft" data-testid="demo-day-label">
          {demoDayLabel(today.iso, t, lang)}
        </p>
      ) : null}
      {today.meals.map((m, i) => (
        <div key={m.key} className="flex flex-col gap-2.5">
          {i > 0 ? <div aria-hidden="true" className="h-px bg-[#ECECEF]" /> : null}
          <article className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3">
            <DishImage recipeId={m.recipeId} className="h-14 w-16 rounded-xl" />
            <div className="flex min-w-0 flex-col">
              <span className="text-xs text-ink-muted">
                {m.meal.kind === "meal" ? t(`dapur.meal.${m.meal.id}` as MessageKey) : t("beranda.today.slot", { n: String(m.meal.n) })} ·{" "}
                {t("beranda.today.portions", { n: String(m.portions), adults: String(profile.adults), children: String(profile.children) })}
              </span>
              <span className="truncate text-[15px] font-extrabold text-ink">{m.name}</span>
              <span className="text-sm font-bold text-brand">
                {m.cost ? (
                  <>
                    <MoneyText value={m.cost} /> {t("beranda.today.perCook")}
                  </>
                ) : (
                  <span className="font-semibold text-ink-soft">{t("beranda.today.incomplete")}</span>
                )}
              </span>
            </div>
            <Link to={m.to} className={LINK}>
              {t("beranda.today.ingredients")}
            </Link>
          </article>
        </div>
      ))}
    </div>
  );
}

export function TodayMenu() {
  const t = useT();
  const profile = useActiveProfile();
  return (
    <section aria-label={t("beranda.today.title")} className="flex flex-col gap-2.5 rounded-[20px] bg-card p-3.5">
      <h2 className="text-[17px] font-extrabold text-ink">{t("beranda.today.title")}</h2>
      {profile ? <TodayMeals profile={profile} /> : <EmptyState />}
    </section>
  );
}

export function SellCard() {
  const t = useT();
  return (
    <Card
      aria-label={t("beranda.sell.title")}
      tone="soft"
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5"
    >
      <div className="flex flex-col gap-0.5">
        <h2 className="text-[15px] font-extrabold text-ink">{t("beranda.sell.title")}</h2>
        <p className="text-[13px] text-ink-soft">{t("beranda.sell.text")}</p>
      </div>
      <Link to="/app/jual" className={`${LINK} bg-card`}>
        {t("beranda.sell.action")}
      </Link>
    </Card>
  );
}
