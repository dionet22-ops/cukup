/**
 * Recipe detail `/app/hidangan/:recipeId` (bento-ui Requirement 11, spec buku-resep R4; design
 * `ResepDetail.dc.html` and `ResepCaraMasak.dc.html`).
 *
 * Hero, chips, the Engine cost card with the portions stepper, tabs Bahan | Cara masak (`?view=cara`),
 * ingredient rows with the "Ada" mark, the swap hint, and the existing price-change breakdown in a
 * collapsible section. Every number comes from POST /schedule/cost, /dishes/{id}/delta and
 * /swaps/evaluate; the explanation comes from POST /explain. The screen only formats integers.
 * Driver bar widths are a layout ratio of the engine contributions, never a displayed amount.
 */

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";

import { BentoGrid } from "../../components/bento/BentoGrid";
import { Island } from "../../components/bento/Island";
import { Tile } from "../../components/bento/Tile";
import { DishImage } from "../../components/DishImage";
import { HargaSheet } from "../../components/HargaSheet";
import { AuditFooter, EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { DeltaChip, DeltaText, MoneyText, PercentText } from "../../components/money";
import { Badge } from "../../components/SourceBadge";
import { SourceScope } from "../../components/SourceScope";
import { dictionaries, type MessageKey, nameOf, translate, useT } from "../../i18n";
import { getCommodities, getPrices, getRecipes, MissingPriceApiError, postDelta, postExplain, postSwaps } from "../../lib/api";
import { dishName } from "../../lib/displayName";
import { barWidths } from "../../lib/driverBars";
import { formatRupiah } from "../../lib/format";
import { direction } from "../../lib/money";
import type { Badge as BadgeSource } from "../../lib/schemas";
import { useLanguage } from "../../state/language";
import { useActiveProfile, useActiveSlot } from "../../state/activeSlot";
import type { Profile } from "../../state/profile";
import { DishCostCard, DishLines, useDishLines } from "./DishIngredients";
import { stepsFor } from "./recipeBook";
import { ResepSteps } from "./ResepSteps";
import { TambahJadwalSheet } from "./TambahJadwalSheet";

interface RawDriver {
  commodity_id: string;
  contribution: number;
}

type View = "bahan" | "cara";

const TAB_BASE =
  "flex min-h-11 items-center justify-center rounded-xl text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const BAR_PRIMARY =
  "flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-brand text-[15px] font-extrabold text-brand-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const BAR_SECONDARY =
  "flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-brand bg-card text-[15px] font-extrabold text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

export function DetailHidangan() {
  const profile = useActiveProfile();
  const { recipeId = "" } = useParams();
  if (!profile) return null;
  return <DetailFor profile={profile} recipeId={recipeId} />;
}

function DetailFor({ profile, recipeId }: { profile: Profile; recipeId: string }) {
  const t = useT();
  const lang = useLanguage();
  const demo = useActiveSlot() === "demo";
  const [params, setParams] = useSearchParams();
  const view: View = params.get("view") === "cara" ? "cara" : "bahan";
  const [sheetFor, setSheetFor] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const lines = useDishLines(profile, recipeId);
  const delta = useQuery({
    queryKey: ["delta", recipeId, profile.province, profile.periodPrev, profile.periodNow, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postDelta(profile, recipeId),
    placeholderData: (previous) => previous,
  });
  const swaps = useQuery({
    queryKey: ["swaps", recipeId, profile.province, profile.periodNow, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postSwaps(profile, recipeId),
  });
  const commodities = useQuery({ queryKey: ["commodities"], queryFn: getCommodities });
  const prices = useQuery({
    queryKey: ["prices", profile.province, profile.periodNow],
    queryFn: () => getPrices(profile.province, profile.periodNow),
  });
  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  const recipeInfo = recipes.data?.data.recipes.find((r) => r.id === recipeId);

  const result = delta.data;
  const d = result?.data.delta;
  const missingPrice = delta.error instanceof MissingPriceApiError ? delta.error.commodityIds : null;
  const commodityList = commodities.data?.data.commodities ?? [];
  const priceRows = prices.data?.data.prices ?? [];
  const commodityName = (id: string) => nameOf(lang, commodityList.find((x) => x.id === id) ?? { id });
  const badgeOf = (id: string): BadgeSource => {
    if (profile.overrides[id] !== undefined) return "yours";
    return priceRows.find((p) => p.commodity_id === id)?.badge ?? "official";
  };

  const rawDelta = (result?.raw as { delta?: { drivers?: RawDriver[] } } | undefined)?.delta;
  const rawDrivers = rawDelta?.drivers ?? [];
  const widths = barWidths(rawDrivers.map((r) => r.contribution));
  const originalName = result
    ? lang === "en"
      ? result.data.recipe_name_en
      : result.data.recipe_name_id
    : recipeInfo
      ? nameOf(lang, recipeInfo)
      : "";
  // money-first R1.6: engine display name in the header, "dari <original>" when it differs.
  const recipeName = result
    ? dishName({ ...result.data, id: recipeId, name_id: result.data.recipe_name_id, name_en: result.data.recipe_name_en }, lang)
    : originalName;
  const renamedFrom = recipeName && originalName && recipeName !== originalName ? originalName : null;


  // Facts for the explainer are the engine's own JSON plus display names (strings only).
  const facts = rawDelta
    ? {
        ...rawDelta,
        recipe_name: recipeName,
        drivers: rawDrivers.map((r) => ({ ...r, commodity_name: commodityName(r.commodity_id) })),
      }
    : null;
  const explain = useQuery({
    queryKey: ["explain", "dish_delta", recipeId, lang, result?.data.price_snapshot_id, result?.data.price_snapshot_id_prev, profile.overrides, commodityList.length],
    queryFn: () => postExplain("dish_delta", facts, lang),
    enabled: facts !== null && !commodities.isPending,
  });

  const steps = stepsFor(lang, recipeInfo);
  const tagChips = (recipeInfo?.tags ?? []).filter((tag) => `resep.tag.${tag}` in dictionaries.id);
  const scopeMeta = result?.data ?? null;
  const topSwap = swaps.data?.data.swaps[0];
  const swapDishName = topSwap ? dishName({ ...topSwap, id: recipeId, name_id: originalName, name_en: originalName }, lang) : null;
  const sheetPrice = sheetFor ? priceRows.find((p) => p.commodity_id === sheetFor) : undefined;
  const topDriverId = d?.drivers[0]?.commodity_id ?? null;
  const dir = d ? direction(d.delta_rupiah) : "flat";
  const prevMonth = result ? translate(lang, `month.${result.data.period_prev.slice(5, 7)}` as MessageKey) : "";

  const setView = (next: View) => {
    const copy = new URLSearchParams(params);
    if (next === "cara") copy.set("view", "cara");
    else copy.delete("view");
    setParams(copy, { replace: true });
  };

  // A refused delta (missing_price) adds no chip: the total itself reads "Estimasi belum lengkap".
  const change =
    lines.portions === 1 && d ? (
      <span className="self-start rounded-full bg-up-soft px-2 py-0.5 text-xs" data-testid="detail-change">
        <DeltaChip value={d.delta_rupiah} /> {t("detail.cost.vsPrev", { prev: prevMonth })}
      </span>
    ) : null;

  return (
    <div className="space-y-0">
      <div className="relative -mx-4 -mt-4 h-[260px]">
        <DishImage
          recipeId={recipeId}
          alt={recipeName}
          tags={recipeInfo?.tags}
          placeholderLabel={t("resep.photoSoon")}
          className="block h-[260px] w-full"
        />
        <Link
          to="/app/dapur?tab=resep"
          aria-label={t("detail.backToBook")}
          className="absolute left-3.5 top-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <span aria-hidden="true" className="text-xl">
            {"\u2039"}
          </span>
        </Link>
        {demo ? (
          <span className="absolute right-3.5 top-5 rounded-full bg-note px-2.5 py-1.5 text-xs font-bold">
            {t("detail.demoChip")}
          </span>
        ) : null}
      </div>

      <div className="relative -mx-4 -mt-6 space-y-3.5 rounded-t-[24px] bg-paper px-4 pt-5">
        <div className="space-y-1.5">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">{recipeName || t("detail.title")}</h1>
          {renamedFrom ? (
            <p className="text-sm text-ink-muted" data-testid="detail-from">
              {t("dish.from", { name: renamedFrom })}
            </p>
          ) : null}
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label={t("detail.view.label")}>
            {tagChips.map((tag) => (
              <li key={tag} className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-bold text-green-deep">
                {t(`resep.tag.${tag}` as MessageKey)}
              </li>
            ))}
            {steps.length > 0 ? (
              <li className="rounded-full bg-badge-official-bg px-2.5 py-1 text-xs font-bold text-badge-official-fg">
                {t("resep.steps.count", { n: String(steps.length) })}
              </li>
            ) : null}
          </ul>
          {scopeMeta ? <SourceScope scope={scopeMeta.province} period={scopeMeta.period} /> : null}
        </div>

        <DishCostCard profile={profile} dishName={recipeName || recipeId} state={lines} change={change} />

        {missingPrice ? (
          <div className="space-y-2 rounded-[20px] bg-badge-reference-bg px-4 py-3" data-testid="detail-missing">
            <p className="text-sm text-ink-soft">
              {t("resep.noPrice", { names: missingPrice.map((id) => commodityName(id).toLowerCase()).join(", ") })}
            </p>
            {missingPrice.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setSheetFor(id)}
                className="inline-flex min-h-11 items-center rounded-xl border border-line bg-card px-4 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {t("resep.missingAction", { name: commodityName(id).toLowerCase() })}
              </button>
            ))}
          </div>
        ) : null}

        <div role="tablist" aria-label={t("detail.view.label")} className="grid grid-cols-2 gap-1 rounded-2xl bg-[#E8E7E3] p-1">
          {(["bahan", "cara"] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`resep-tab-${id}`}
              aria-selected={view === id}
              aria-controls={`resep-panel-${id}`}
              onClick={() => setView(id)}
              className={`${TAB_BASE} ${view === id ? "bg-brand font-bold text-brand-ink" : "font-semibold text-ink-soft"}`}
            >
              {t(`detail.view.${id}` as MessageKey)}
            </button>
          ))}
        </div>

        {view === "bahan" ? (
          <div id="resep-panel-bahan" role="tabpanel" aria-labelledby="resep-tab-bahan" className="space-y-3.5">
            <section aria-label={t("detail.view.bahan")} className="rounded-[20px] bg-card px-4 py-1">
              {lines.cost.isPending ? <Skeleton lines={3} /> : null}
              <DishLines recipeId={recipeId} state={lines} commodityName={commodityName} />
            </section>

            {topSwap ? (
              <section aria-label={t("detail.swap.label")} className="space-y-1.5 rounded-[20px] bg-brand-soft px-4 py-3.5" data-testid="detail-swap">
                <p className="text-xs font-bold uppercase text-green-deep">{t("detail.swap.label")}</p>
                <p className="text-[15px] font-extrabold">
                  {commodityName(topSwap.from_commodity)} {"\u2192"} {commodityName(topSwap.to_commodity)}
                  {swapDishName && swapDishName !== originalName ? (
                    <span className="block text-sm font-bold" data-testid="detail-swap-dish">
                      {originalName} {"\u2192"} {swapDishName}
                    </span>
                  ) : null}
                </p>
                <p className="text-sm text-ink-soft" data-money="rupiah">
                  {t("detail.swap.body", { amount: formatRupiah(topSwap.savings, "magnitude") })}{" "}
                  {lang === "en" ? topSwap.flavor_note_en : topSwap.flavor_note_id}
                </p>
                <Link to="/app/rencana" className="inline-flex min-h-11 items-center text-sm font-bold text-brand underline">
                  {t("detail.swapLink")}
                </Link>
              </section>
            ) : null}

            {topDriverId ? (
              <Island dot tone={dir === "up" ? "up" : "save"}>
                <button
                  type="button"
                  onClick={() => setSheetFor(topDriverId)}
                  className="min-h-11 text-left font-semibold text-white underline"
                >
                  {t("detail.marketDiffers")}
                </button>
              </Island>
            ) : null}

            {delta.isPending ? <Skeleton lines={2} /> : null}
            {delta.isError && !result && !missingPrice ? <ErrorState error={delta.error} onRetry={() => delta.refetch()} /> : null}

            {result && d ? (
              <details className="rounded-[20px] bg-card p-4" data-testid="detail-more">
                <summary className="flex min-h-11 cursor-pointer items-center font-bold">{t("detail.more")}</summary>
                <div className="mt-3">
                  <BentoGrid>
                    <Tile variant="colored" color={dir === "down" ? "green" : "coral"} span={2} className="h-fit self-start">
                      <p className="text-sm font-semibold">{t("detail.title")}</p>
                      <p className="text-xs" data-testid="detail-period">
                        {t("detail.period", { prev: result.data.period_prev, now: result.data.period })} · {t("detail.basis")}
                      </p>
                      <p className="mt-2 flex flex-wrap items-baseline gap-2 text-lg">
                        <span className="flex flex-col">
                          <span className="text-xs">{t("detail.before")}</span>
                          <MoneyText value={d.cost_prev} className="text-xl font-bold" />
                        </span>
                        <span aria-hidden="true">{"\u2192"}</span>
                        <span className="flex flex-col">
                          <span className="text-xs">{t("detail.after")}</span>
                          <MoneyText value={d.cost_now} className="text-2xl font-extrabold" />
                        </span>
                      </p>
                      <p className="mt-2 text-sm font-semibold">{t("detail.change")}</p>
                      <p className="flex flex-wrap items-baseline gap-3 text-lg font-bold">
                        <DeltaText value={d.delta_rupiah} kind="rupiah" />
                        {d.delta_bps ? <DeltaText value={d.delta_bps} kind="percent" /> : null}
                      </p>
                      {d.delta_bps ? (
                        <p className="text-sm" data-testid="exact-bps">
                          {t("detail.exact", { bps: "" }).trimEnd()} <PercentText value={d.delta_bps} mode="signed" />
                        </p>
                      ) : null}
                    </Tile>

                    <Tile variant="white" span={2}>
                      <h2 className="text-lg font-semibold">{t("detail.drivers")}</h2>
                      {d.drivers.length === 0 ? (
                        <EmptyState>{t("home.empty")}</EmptyState>
                      ) : (
                        <ul className="mt-3 space-y-3" data-testid="drivers">
                          {d.drivers.map((driver, i) => {
                            const up = direction(driver.contribution) === "up";
                            return (
                              <li key={driver.commodity_id}>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="flex flex-wrap items-center gap-2">
                                    <span className="font-medium">{commodityName(driver.commodity_id)}</span>
                                    <Badge source={badgeOf(driver.commodity_id)} />
                                  </span>
                                  <DeltaText
                                    value={driver.contribution}
                                    kind="rupiah"
                                    className={`shrink-0 ${up ? "text-up" : "text-down"}`}
                                  />
                                </div>
                                <div className="mt-1 h-2 w-full rounded-full bg-line/60" aria-hidden="true">
                                  <div
                                    className={`h-2 rounded-full ${up ? "bg-up" : "bg-down"}`}
                                    style={{ width: `${widths[i] ?? 0}%` }}
                                  />
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </Tile>

                    <Tile variant="white" span={2}>
                      <h2 className="text-lg font-semibold">{t("detail.why")}</h2>
                      {explain.isPending ? <Skeleton lines={2} /> : null}
                      {explain.isError ? <ErrorState error={explain.error} onRetry={() => explain.refetch()} /> : null}
                      {explain.data ? (
                        <p className="mt-2" data-testid="explanation">
                          {explain.data.data.text}
                        </p>
                      ) : null}
                    </Tile>
                  </BentoGrid>
                </div>
              </details>
            ) : null}

            <p className="text-xs leading-normal text-ink-muted">{t("detail.ownedNote")}</p>

            {result ? (
              <AuditFooter
                items={[
                  { label: "now", snapshotId: result.data.price_snapshot_id, period: result.data.period, province: result.data.province },
                  { label: "prev", snapshotId: result.data.price_snapshot_id_prev, period: result.data.period_prev, province: result.data.province },
                ]}
              />
            ) : null}
          </div>
        ) : (
          <div id="resep-panel-cara" role="tabpanel" aria-labelledby="resep-tab-cara">
            <ResepSteps steps={steps} />
          </div>
        )}

        <div
          className={`sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 -mx-4 grid gap-2.5 border-t border-line bg-card px-4 pb-4 pt-3 ${
            view === "cara" ? "grid-cols-2" : "grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
          }`}
          data-testid="detail-actions"
        >
          <button type="button" onClick={() => setAdding(true)} className={view === "cara" ? BAR_SECONDARY : BAR_PRIMARY}>
            {t("detail.addToSchedule")}
          </button>
          <Link
            to={`/app/hidangan/${encodeURIComponent(recipeId)}/masak`}
            className={view === "cara" ? BAR_PRIMARY : BAR_SECONDARY}
          >
            {t(view === "cara" ? "detail.startCook" : "detail.cook")}
          </Link>
        </div>
      </div>

      {adding ? (
        <TambahJadwalSheet
          recipeId={recipeId}
          dishName={recipeName || recipeId}
          costPerCook={d ? d.cost_now : null}
          onClose={() => setAdding(false)}
        />
      ) : null}

      {sheetFor ? (
        <HargaSheet
          commodityId={sheetFor}
          name={commodityName(sheetFor)}
          officialPrice={sheetPrice?.price_per_ref_unit ?? null}
          officialSource={sheetPrice?.badge === "reference_estimate" ? "reference_estimate" : "official"}
          unit={commodityList.find((x) => x.id === sheetFor)?.base_unit}
          onClose={() => setSheetFor(null)}
        />
      ) : null}
    </div>
  );
}
