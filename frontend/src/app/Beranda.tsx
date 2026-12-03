/**
 * Beranda (superapp-v1 Requirements 1.1-1.9, 3.6, 3.7, buku-resep batch B): greeting (the app shell
 * owns the header), one hero card, the module tiles, today's menu and the sell card.
 * The hero shows today's first meal with its photo, name and Engine cost; without a meal (or while
 * it loads) it falls back to the generic hero. Each section has its own error boundary and loading
 * placeholder. No money is computed here.
 */

import { Link } from "react-router";

import { DishImage } from "../components/DishImage";
import { MoneyText } from "../components/money";
import { type MessageKey, useT } from "../i18n";
import { useActiveProfile, useActiveSlot } from "../state/activeSlot";
import type { Profile } from "../state/profile";
import { useClock } from "./clock";
import { greeting } from "./greeting";
import { ModuleGrid } from "./ModuleGrid";
import { Section } from "./SectionBoundary";
import { SellCard, TodayMenu } from "./TodayMenu";
import { type TodayMeal, useTodayMeals } from "./todayMeals";

/** Fictional demo household name (Demo_Slot only). */
export const DEMO_HOUSEHOLD_NAME = "Keluarga Demo";

function Greeting({ name }: { name: string | null }) {
  const t = useT();
  const clock = useClock();
  const band = t(`beranda.greeting.${greeting(clock().getHours())}` as MessageKey);
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-[28px] font-extrabold leading-tight text-ink">
        {name ? t("beranda.greetingName", { greeting: band, name }) : band}
      </h1>
      <p className="text-sm text-ink-muted">{t("beranda.question")}</p>
    </div>
  );
}

const HERO_ACTION =
  "flex min-h-11 shrink-0 items-center justify-center rounded-[14px] bg-card px-4 text-sm font-extrabold text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

/**
 * One hero element for both states, so "Buka Dapur" stays the same DOM node while the meal loads:
 * the generic brand card (no meal yet, or none today) and the photo card for today's first meal.
 */
function HeroCard({ demo, first }: { demo: boolean; first: TodayMeal | undefined }) {
  const t = useT();
  const meal = first
    ? first.meal.kind === "meal"
      ? t(`dapur.meal.${first.meal.id}` as MessageKey)
      : t("beranda.today.slot", { n: String(first.meal.n) })
    : "";
  return (
    <section
      aria-label={t("beranda.heroTitle")}
      className={`relative overflow-hidden rounded-[24px] shadow-[0_6px_18px_rgba(11,12,16,.10)] ${
        first ? "h-[200px] bg-peach text-white" : "max-h-[160px] bg-brand p-4 text-brand-ink"
      }`}
      data-testid={first ? "beranda-hero-meal" : undefined}
    >
      {first ? <DishImage recipeId={first.recipeId} className="absolute inset-0 h-full w-full" /> : null}
      {first ? (
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,12,16,0)_30%,rgba(11,12,16,.78)_100%)]" />
      ) : null}
      <div
        className={
          first
            ? "absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-2.5"
            : "flex flex-col items-start justify-between gap-2"
        }
      >
        {first ? (
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs font-bold uppercase opacity-90">{t("beranda.hero.label", { meal })}</span>
            <span className="text-[22px] font-extrabold leading-tight" data-testid="hero-dish">
              {first.name}
            </span>
            <span className="text-sm" data-testid="hero-cost">
              {first.cost ? (
                <>
                  <MoneyText value={first.cost} /> {t("beranda.today.perCook")}
                </>
              ) : (
                t("beranda.today.incomplete")
              )}
            </span>
          </div>
        ) : (
          <div>
            {demo ? (
              <span className="mb-1 inline-block rounded-full bg-card px-2 text-xs font-medium leading-5 text-ink">
                {t("beranda.heroTag")}
              </span>
            ) : null}
            <h2 className="text-base font-semibold leading-snug">{t("beranda.heroTitle")}</h2>
            <p className="line-clamp-2 text-sm leading-snug opacity-90">{t("beranda.heroText")}</p>
          </div>
        )}
        <Link to="/app/dapur" className={HERO_ACTION}>
          {t("beranda.heroAction")}
        </Link>
      </div>
    </section>
  );
}

/** Photo hero for today's first meal. The cost is the Engine figure of that meal. */
function MealHero({ profile, demo }: { profile: Profile; demo: boolean }) {
  const today = useTodayMeals(profile);
  return <HeroCard demo={demo} first={today.status === "ready" ? today.meals[0] : undefined} />;
}

function Hero({ demo }: { demo: boolean }) {
  const profile = useActiveProfile();
  return profile ? <MealHero profile={profile} demo={demo} /> : <HeroCard demo={demo} first={undefined} />;
}

export function Beranda() {
  const demo = useActiveSlot() === "demo";
  const name = demo ? DEMO_HOUSEHOLD_NAME : null;
  return (
    <div className="flex flex-col gap-4" data-testid="beranda">
      <Section>
        <Greeting name={name} />
      </Section>
      <Section>
        <Hero demo={demo} />
      </Section>
      <Section>
        <ModuleGrid />
      </Section>
      <Section>
        <TodayMenu />
      </Section>
      <Section>
        <SellCard />
      </Section>
    </div>
  );
}
