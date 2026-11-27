/**
 * "Pasar": price movers for the household's menu, split into "Menambah biaya" and "Mengurangi biaya"
 * (bento-ui task 7.8, Requirements 12.1 to 12.3). Order and every number come from
 * POST /market/movers; the screen only groups and displays.
 */

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { z } from "zod";

import { HargaSheet } from "../../components/HargaSheet";
import { EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { DeltaText, EngineLabel, MoneyText } from "../../components/money";
import { Badge } from "../../components/SourceBadge";
import { SourceScope } from "../../components/SourceScope";
import { BentoGrid } from "../../components/bento/BentoGrid";
import { Tile } from "../../components/bento/Tile";
import { nameOf, periodLabel, useT } from "../../i18n";
import { getCommodities, postMarketMovers } from "../../lib/api";
import { direction } from "../../lib/money";
import { partitionMovers } from "../../lib/plan";
import type { moversResponse } from "../../lib/schemas";
import { useLanguage } from "../../state/language";
import { useActiveProfile } from "../../state/activeSlot";
import type { Profile } from "../../state/profile";

type Mover = z.infer<typeof moversResponse>["market"]["movers"][number];

export function useMarketMovers(profile: Profile) {
  return useQuery({
    queryKey: [
      "movers",
      profile.province,
      profile.periodPrev,
      profile.periodNow,
      profile.favoriteRecipeIds,
      profile.overrides,
      profile.adults,
      profile.children,
      profile.childFactorPermille,
    ],
    queryFn: () => postMarketMovers(profile),
    placeholderData: (previous) => previous,
  });
}

/** Sign of the engine impact (-1, 0, 1) for `partitionMovers`; no money value is read or computed. */
function withSign(mover: Mover): { mover: Mover; impact: number } {
  const dir = direction(mover.impact);
  return { mover, impact: dir === "up" ? 1 : dir === "down" ? -1 : 0 };
}

export function Pasar() {
  const profile = useActiveProfile();
  if (!profile) return null;
  return <PasarFor profile={profile} />;
}

function PasarFor({ profile }: { profile: Profile }) {
  const t = useT();
  const lang = useLanguage();
  const movers = useMarketMovers(profile);
  const commodities = useQuery({ queryKey: ["commodities"], queryFn: getCommodities });
  const [sheetFor, setSheetFor] = useState<Mover | null>(null);

  const commodityList = commodities.data?.data.commodities ?? [];
  const commodityName = (id: string) => {
    const c = commodityList.find((x) => x.id === id);
    return nameOf(lang, c ?? { id });
  };

  const data = movers.isError ? undefined : movers.data?.data;
  const groups = data ? partitionMovers(data.market.movers.map(withSign)) : null;

  const renderRow = ({ mover }: { mover: Mover }) => {
    const name = commodityName(mover.commodity_id);
    const unit = commodityList.find((x) => x.id === mover.commodity_id)?.base_unit ?? "g";
    const priceKey = unit === "ml" ? "pasar.pricePerLitre" : unit === "pcs" ? "pasar.pricePerPiece" : "pasar.pricePerKg";
    return (
      <li key={mover.commodity_id} className="flex min-h-16 items-center gap-3 rounded-2xl bg-tile p-3 text-ink">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{name}</span>
          <span className="flex flex-wrap items-center gap-2 text-sm text-ink-soft" data-testid="mover-price">
            <span>{t(priceKey)}</span>
            <MoneyText value={mover.price_now} />
            <Badge source={mover.badge_now} stale={mover.is_stale_now} />
          </span>
        </span>
        <span className="flex flex-col items-end text-sm font-semibold" data-testid="mover-impact">
          <span className="text-xs font-normal text-ink-soft">{t("pasar.impact")}</span>
          <DeltaText value={mover.impact} kind="rupiah" />
          {mover.delta_bps ? <DeltaText value={mover.delta_bps} kind="percent" className="font-normal" /> : null}
        </span>
        <button
          type="button"
          onClick={() => setSheetFor(mover)}
          aria-label={t("pasar.changePriceFor", { name })}
          className="min-h-11 shrink-0 rounded-xl border border-line px-3 font-medium"
        >
          {t("pasar.changePrice")}
        </button>
      </li>
    );
  };

  const section = (title: string, rows: { mover: Mover; impact: number }[], testId: string) => (
    <Tile span={4} className="space-y-3" as="section">
      <h2 className="text-lg font-extrabold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-soft">{t("pasar.empty")}</p>
      ) : (
        <ul className="space-y-2" aria-label={title} data-testid={testId}>
          {rows.map(renderRow)}
        </ul>
      )}
    </Tile>
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t("pasar.title")}</h1>
        <p className="text-sm text-ink-soft">{t("pasar.subtitle")}</p>
        <p className="text-sm text-ink-soft">
          {t("period.range", {
            prev: periodLabel(lang, profile.periodPrev),
            now: periodLabel(lang, profile.periodNow),
          })}{" "}
          <EngineLabel />
        </p>
        {data ? <SourceScope scope={data.province} period={data.period} /> : null}
      </div>

      {movers.isPending ? <Skeleton lines={4} /> : null}
      {movers.isError ? <ErrorState error={movers.error} onRetry={() => movers.refetch()} /> : null}
      {data && data.market.movers.length === 0 ? <EmptyState>{t("pasar.empty")}</EmptyState> : null}

      {groups && data && data.market.movers.length > 0 ? (
        <BentoGrid>
          {section(t("pasar.up"), groups.increase, "movers-up")}
          {section(t("pasar.down"), groups.decrease, "movers-down")}
        </BentoGrid>
      ) : null}

      {sheetFor ? (
        <HargaSheet
          commodityId={sheetFor.commodity_id}
          name={commodityName(sheetFor.commodity_id)}
          officialPrice={sheetFor.price_now}
          officialSource={sheetFor.badge_now === "yours" ? "official" : sheetFor.badge_now}
          unit={commodityList.find((x) => x.id === sheetFor.commodity_id)?.base_unit}
          onClose={() => setSheetFor(null)}
        />
      ) : null}
    </div>
  );
}
