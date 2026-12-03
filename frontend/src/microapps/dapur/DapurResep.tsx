/**
 * Dapur, Resep tab (spec buku-resep R3.4-R3.7, design `DapurResep.dc.html`).
 *
 * A 2-column grid of every recipe. Each card is one link to the detail page and shows the Engine
 * cost per cook at 1x family portion and the Engine change vs the previous month, both from one
 * `/dishes/ranking` request over all recipes. A recipe the Engine lists as unpriced shows
 * "Estimasi belum lengkap" and no rupiah. The screen formats integers only.
 */

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { DishImage } from "../../components/DishImage";
import { HargaSheet } from "../../components/HargaSheet";
import { ErrorState, Skeleton } from "../../components/layout";
import { DeltaChip, MoneyText } from "../../components/money";
import { Card } from "../../components/ui";
import { type MessageKey, type Translate, nameOf, periodLabel, translate, useT } from "../../i18n";
import { getCommodities, getRecipes, postRecipeBook } from "../../lib/api";
import { formatRupiah, type Lang } from "../../lib/format";
import { weekOf } from "../../lib/week";
import { activeScheduleStore, useActiveSchedule } from "../../state/activeSlot";
import { useLanguage } from "../../state/language";
import type { Profile } from "../../state/profile";
import { type Meal, setSlot, visibleSlots } from "../../state/schedule";
import { cardModels, missingSummary, type RecipeCardModel } from "./recipeBook";

/** "Selasa, 3 November" for a pick-mode banner. Calendar formatting only. */
function dayLabelOf(lang: Lang, iso: string, t: Translate): string {
  const weekday = t(`weekday.long.${weekOf(iso).indexOf(iso)}` as MessageKey);
  return `${weekday}, ${Number(iso.slice(8, 10))} ${translate(lang, `month.${iso.slice(5, 7)}` as MessageKey)}`;
}

const CARD =
  "flex flex-col overflow-hidden rounded-[20px] bg-card text-ink shadow-[0_1px_2px_rgba(11,12,16,.06),0_6px_18px_rgba(11,12,16,.06)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const CHIP_INCOMPLETE = "self-start rounded-full bg-badge-reference-bg px-2 py-0.5 text-xs font-bold text-badge-reference-fg";

export function DapurResep({ profile, pick = null }: { profile: Profile; pick?: { date: string; meal: Meal } | null }) {
  const t = useT();
  const lang = useLanguage();
  const navigate = useNavigate();
  const [sheetFor, setSheetFor] = useState<string | null>(null);
  const schedule = useActiveSchedule();

  // Pick mode (buku-resep batch B): the chosen recipe goes into the Draft_Schedule slot, same rule as
  // "Tambah ke jadwal" (an empty slot gets 1 portion, a filled one keeps its portions). Nothing is saved.
  const pickMeal = pick ? t(`dapur.meal.${pick.meal}` as MessageKey) : "";
  const choose = (recipeId: string) => {
    if (!pick) return;
    const existing = visibleSlots(schedule).find((s) => s.date === pick.date && s.meal === pick.meal);
    activeScheduleStore().update((s) =>
      setSlot(s, { date: pick.date, meal: pick.meal, recipeId, portions: existing?.portions ?? 1 }),
    );
    navigate(`/app/dapur?tab=jadwal&day=${pick.date}`);
  };
  const pickDay = pick ? dayLabelOf(lang, pick.date, t) : "";

  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  const commodities = useQuery({ queryKey: ["commodities"], queryFn: getCommodities });
  const recipeList = recipes.data?.data.recipes ?? [];
  const ids = recipeList.map((r) => r.id);
  const book = useQuery({
    queryKey: ["recipeBook", ids, profile.province, profile.periodPrev, profile.periodNow, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postRecipeBook(profile, ids),
    enabled: ids.length > 0,
    placeholderData: (previous) => previous,
  });

  const commodityList = commodities.data?.data.commodities ?? [];
  const commodityName = (id: string) => nameOf(lang, commodityList.find((c) => c.id === id) ?? { id });
  const lower = (s: string) => s.toLowerCase();

  const ranking = book.isError ? undefined : book.data?.data;
  const cards = cardModels(recipeList, ranking);
  const missing = missingSummary(cards);
  const firstMissing = missing.commodityIds[0];

  return (
    <section aria-labelledby="resep-title" className="space-y-3" data-testid="dapur-resep">
      <div className="space-y-1">
        <h2 id="resep-title" className="text-[28px] font-extrabold leading-tight tracking-tight">
          {t("resep.title")}
        </h2>
        {recipes.data ? (
          <p className="text-sm text-ink-muted" data-testid="resep-sub">
            {t("resep.sub", {
              count: String(recipeList.length),
              adults: String(profile.adults),
              children: String(profile.children),
            })}
          </p>
        ) : null}
      </div>

      {pick ? (
        <Card tone="sage" className="flex flex-col gap-1.5" data-testid="resep-pick-banner">
          <p className="text-sm font-extrabold text-green-deep">{t("dapur.pick.banner", { meal: pickMeal, day: pickDay })}</p>
          <p className="text-xs text-ink-soft">{t("dapur.pick.note")}</p>
          <Link
            to={`/app/dapur?tab=jadwal&day=${pick.date}`}
            className="inline-flex min-h-11 items-center self-start rounded-xl border border-edge bg-card px-4 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {t("dapur.pick.cancel")}
          </Link>
        </Card>
      ) : null}

      {recipes.isPending ? <Skeleton lines={4} /> : null}
      {recipes.isError ? <ErrorState error={recipes.error} onRetry={() => void recipes.refetch()} /> : null}
      {book.isError ? <ErrorState error={book.error} onRetry={() => void book.refetch()} /> : null}

      {recipeList.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3" data-testid="resep-grid">
          {cards.map((card) => (
            <li key={card.recipe.id} className="flex">
              <RecipeCard
                card={card}
                commodityName={commodityName}
                lower={lower}
                onPick={pick ? () => choose(card.recipe.id) : undefined}
                pickMealLabel={pickMeal}
              />
            </li>
          ))}
        </ul>
      ) : null}

      {firstMissing ? (
        <div className="space-y-2 rounded-[20px] bg-badge-reference-bg px-4 py-3.5" data-testid="resep-missing">
          <p className="text-sm font-extrabold text-badge-reference-fg">
            {t("resep.missingTitle", { count: String(missing.recipeCount) })}
          </p>
          <p className="text-sm leading-snug text-ink-soft">
            {t("resep.missingBody", { names: missing.commodityIds.map((id) => lower(commodityName(id))).join(", ") })}
          </p>
          {missing.commodityIds.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setSheetFor(id)}
              className="inline-flex min-h-11 items-center rounded-xl border border-line bg-card px-4 text-sm font-bold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {t("resep.missingAction", { name: lower(commodityName(id)) })}
            </button>
          ))}
        </div>
      ) : null}

      {ranking ? (
        <p className="text-xs leading-normal text-ink-muted" data-testid="resep-footnote">
          {t("resep.footnote", {
            period: periodLabel(lang, ranking.period),
            prev: translate(lang, `month.${ranking.period_prev.slice(5, 7)}` as MessageKey),
          })}
        </p>
      ) : null}

      {sheetFor ? (
        <HargaSheet
          commodityId={sheetFor}
          name={commodityName(sheetFor)}
          officialPrice={null}
          officialSource="reference_estimate"
          unit={commodityList.find((c) => c.id === sheetFor)?.base_unit}
          onClose={() => setSheetFor(null)}
        />
      ) : null}
    </section>
  );
}

function RecipeCard({
  card,
  commodityName,
  lower,
  onPick,
  pickMealLabel,
}: {
  card: RecipeCardModel;
  commodityName: (id: string) => string;
  lower: (s: string) => string;
  /** Pick mode: the whole card is a button that fills the chosen slot instead of opening the detail page. */
  onPick?: () => void;
  pickMealLabel?: string;
}) {
  const t = useT();
  const lang = useLanguage();
  const name = nameOf(lang, card.recipe);
  const teaser = card.teaserIds.map((id, i) => (i === 0 ? commodityName(id) : lower(commodityName(id)))).join(" · ");
  const label = onPick
    ? t("dapur.pick.cardAria", { name, meal: pickMealLabel ?? "" })
    : card.cost.kind === "cost"
      ? t("resep.cardAria", { name, amount: formatRupiah(card.cost.costNow) })
      : card.cost.kind === "missing"
        ? t("resep.cardAriaMissing", { name })
        : name;

  const body = (
    <>
      <DishImage
        recipeId={card.recipe.id}
        tags={card.recipe.tags}
        placeholderLabel={t("resep.photoSoon")}
        className="block h-[124px] w-full"
      />
      <span className="flex flex-col gap-1 px-3 pb-3 pt-2.5">
        <span className="text-[15px] font-extrabold leading-snug">{name}</span>
        {card.cost.kind === "cost" ? (
          <>
            <MoneyText value={card.cost.costNow} className="text-base font-extrabold text-brand" />
            <span className="text-xs text-ink-muted">
              {t("resep.perCook")} · <DeltaChip value={card.cost.delta} />
            </span>
          </>
        ) : card.cost.kind === "missing" ? (
          <>
            <span className={CHIP_INCOMPLETE} data-testid="resep-incomplete">
              {t("resep.incomplete")}
            </span>
            <span className="text-xs text-ink-muted">
              {t("resep.noPrice", { names: card.cost.commodityIds.map((id) => lower(commodityName(id))).join(", ") })}
            </span>
          </>
        ) : (
          <span className="text-xs text-ink-muted">{t("dapur.slot.calculating")}</span>
        )}
        <span className="text-xs text-ink-soft" data-testid="resep-teaser">
          {teaser}
        </span>
      </span>
    </>
  );

  return onPick ? (
    <button
      type="button"
      onClick={onPick}
      aria-label={label}
      className={`${CARD} w-full text-left`}
      data-testid={`resep-card-${card.recipe.id}`}
    >
      {body}
    </button>
  ) : (
    <Link
      to={`/app/hidangan/${encodeURIComponent(card.recipe.id)}`}
      aria-label={label}
      className={`${CARD} w-full`}
      data-testid={`resep-card-${card.recipe.id}`}
    >
      {body}
    </Link>
  );
}
