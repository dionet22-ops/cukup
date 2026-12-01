/**
 * Beranda (superapp-v1 Requirements 1.1-1.9, 3.6, 3.7): greeting (the app shell owns the header), one hero card and the module grid.
 * Each section has its own error boundary and loading placeholder. No money is shown or computed here.
 */

import { Link } from "react-router";

import { type MessageKey, useT } from "../i18n";
import { useActiveSlot } from "../state/activeSlot";
import { useClock } from "./clock";
import { greeting } from "./greeting";
import { ModuleGrid } from "./ModuleGrid";
import { Section } from "./SectionBoundary";
import { SellCard, TodayMenu } from "./TodayMenu";

/** Fictional demo household name (Demo_Slot only). */
export const DEMO_HOUSEHOLD_NAME = "Keluarga Demo";

function Greeting({ name }: { name: string | null }) {
  const t = useT();
  const clock = useClock();
  const band = t(`beranda.greeting.${greeting(clock().getHours())}` as MessageKey);
  return (
    <div>
      <h1 className="text-xl font-semibold text-ink">
        {name ? t("beranda.greetingName", { greeting: band, name }) : band}
      </h1>
      <p className="text-sm text-ink-soft">{t("beranda.question")}</p>
    </div>
  );
}

function Hero({ demo }: { demo: boolean }) {
  const t = useT();
  return (
    <section
      aria-label={t("beranda.heroTitle")}
      className="flex max-h-[160px] flex-col justify-between gap-2 overflow-hidden rounded-[24px] bg-brand p-4 text-brand-ink"
    >
      <div>
        {demo ? (
          <span className="mb-1 inline-block rounded-full bg-card px-2 text-xs font-medium leading-5 text-ink">
            {t("beranda.heroTag")}
          </span>
        ) : null}
        <h2 className="text-base font-semibold leading-snug">{t("beranda.heroTitle")}</h2>
        <p className="line-clamp-2 text-sm leading-snug opacity-90">{t("beranda.heroText")}</p>
      </div>
      <Link
        to="/app/dapur"
        className="flex min-h-11 items-center justify-center self-start rounded-xl bg-card px-4 text-sm font-semibold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {t("beranda.heroAction")}
      </Link>
    </section>
  );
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
