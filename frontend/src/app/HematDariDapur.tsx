/**
 * "Hemat dari dapur" (money-first R2.1): the food lever, kept compact. One section with today's
 * menu (the existing "Menu hari ini" card: thumbnail, name, Engine cost per cook) and the best
 * smart swap: an accepted one, else the first suggestion. Dish names follow the Engine display
 * name after a swap. No money is computed here.
 */

import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { nameOf, useT } from "../i18n";
import { getRecipes } from "../lib/api";
import { dishName } from "../lib/displayName";
import { formatRupiah } from "../lib/format";
import { useActiveProfile } from "../state/activeSlot";
import { useLanguage } from "../state/language";
import type { Profile } from "../state/profile";
import { useMoneySnapshot } from "./moneySnapshot";
import { TodayMenu } from "./TodayMenu";

const LINK =
  "inline-flex min-h-11 items-center justify-center self-start rounded-xl bg-card px-3 text-sm font-bold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

function BestSwap({ profile }: { profile: Profile }) {
  const t = useT();
  const lang = useLanguage();
  const { active } = useMoneySnapshot(profile);
  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  const change = active?.accepted.find((c) => c.kind === "swap") ?? active?.suggestions.find((c) => c.kind === "swap");
  if (!active || !change) {
    return (
      <p className="text-sm text-ink-soft" data-testid="kitchen-swap-none">
        {t("beranda.kitchen.noSwap")}
      </p>
    );
  }

  const accepted = active.accepted.includes(change);
  const recipe = recipes.data?.data.recipes.find((r) => r.id === change.recipe_id);
  const original = recipe ? nameOf(lang, recipe) : (change.recipe_id ?? "");
  const renamed = dishName(
    { ...change, recipe_id: change.recipe_id ?? undefined, id: change.recipe_id ?? undefined, name_id: original, name_en: original },
    lang,
  );
  const label = renamed !== original ? `${original} \u2192 ${renamed}` : original;
  return (
    <div className="flex flex-col gap-0.5" data-testid="kitchen-swap">
      <p className="text-sm font-extrabold text-ink">{label}</p>
      <p className="text-[13px] text-ink-soft">{lang === "en" ? change.description_en : change.description_id}</p>
      <p className="text-[13px] font-bold text-green-deep" data-testid="kitchen-swap-note">
        {accepted
          ? t("beranda.kitchen.accepted", { dish: renamed })
          : t("beranda.kitchen.swapSaving", { amount: formatRupiah(change.savings, "magnitude") })}
      </p>
    </div>
  );
}

export function HematDariDapur() {
  const t = useT();
  const profile = useActiveProfile();
  return (
    <section aria-label={t("beranda.kitchen.title")} className="flex flex-col gap-2.5" data-testid="hemat-dapur">
      <h2 className="text-[17px] font-extrabold text-ink">{t("beranda.kitchen.title")}</h2>
      <TodayMenu />
      {profile ? (
        <div className="flex flex-col gap-2 rounded-[20px] bg-brand-soft p-3.5">
          <BestSwap profile={profile} />
          <Link to="/app/dapur?tab=harga" className={LINK}>
            {t("beranda.kitchen.action")}
          </Link>
        </div>
      ) : null}
    </section>
  );
}
