/**
 * Beranda (money-first R2; earlier: superapp-v1 Requirements 1.1-1.9, 3.6, 3.7): money before food.
 * Order: greeting with the tagline, money hero ("Sisa uang bulan ini"), "Cek kesehatan uang",
 * "Hemat dari dapur", the module grid and the sell teaser. Each section has its own error boundary
 * and loading placeholder. No money is computed here: every figure is an Engine integer.
 */

import { type MessageKey, useT } from "../i18n";
import { useActiveProfile, useActiveSlot } from "../state/activeSlot";
import { CekKesehatan } from "./CekKesehatan";
import { useClock } from "./clock";
import { greeting } from "./greeting";
import { HematDariDapur } from "./HematDariDapur";
import { ModuleGrid } from "./ModuleGrid";
import { MoneyHero } from "./MoneyHero";
import { Section } from "./SectionBoundary";
import { SellCard } from "./TodayMenu";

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
      <p className="text-sm text-ink-muted">{t("beranda.tagline")}</p>
    </div>
  );
}

export function Beranda() {
  const demo = useActiveSlot() === "demo";
  const name = demo ? DEMO_HOUSEHOLD_NAME : null;
  const profile = useActiveProfile();
  return (
    <div className="flex flex-col gap-4" data-testid="beranda">
      <Section>
        <Greeting name={name} />
      </Section>
      <Section>
        <MoneyHero profile={profile} />
      </Section>
      <Section>
        <CekKesehatan profile={profile} />
      </Section>
      <Section>
        <HematDariDapur />
      </Section>
      <Section>
        <ModuleGrid />
      </Section>
      <Section>
        <SellCard />
      </Section>
    </div>
  );
}
