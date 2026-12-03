/**
 * The ten bento tiles of the landing page (bento-ui Requirements 6.2 to 6.4, updated for the super
 * app story). Every rupiah and percent comes from the Demo_Bundle through `useLandingData`; the
 * module tiles carry words only.
 */

import { BentoGrid } from "../components/bento/BentoGrid";
import { Island } from "../components/bento/Island";
import { Tile } from "../components/bento/Tile";
import { DeltaText, MoneyText } from "../components/money";
import { Badge } from "../components/SourceBadge";
import { periodLabel } from "../i18n";
import { Pending, toneClass } from "./parts";
import type { LandingData } from "./useLandingData";

/** Dish shown on the Dapur tile when the bundle ranks it; otherwise the first ranked dish. */
const DAPUR_TILE_DISH = "telur_balado";

export function HeroGrid({ data }: { data: LandingData }) {
  const { profile, movers, plan, topDish, delta, dishes, commodities } = data;
  const commodityName = (id: string) => commodities.find((c) => c.id === id)?.name_en ?? id;
  const firstChange = plan?.plan.changes[0] ?? null;
  const drivers = delta?.delta.drivers.slice(0, 3) ?? [];
  const cookDish = dishes.find((d) => d.recipe_id === DAPUR_TILE_DISH) ?? dishes[0] ?? null;

  return (
    <BentoGrid>
      <Tile span={2} className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold">Why it went up</h2>
        {topDish ? (
          <>
            <p className="font-semibold">
              {topDish.name_en}
              {topDish.delta_bps ? (
                <>
                  {" "}
                  <DeltaText value={topDish.delta_bps} kind="percent" className={toneClass(topDish.delta_bps, "light")} />
                </>
              ) : null}
            </p>
            <ul className="space-y-1 text-sm" aria-label="Cost drivers">
              {drivers.map((d) => (
                <li key={d.commodity_id} className="flex items-center justify-between gap-2">
                  <span>{commodityName(d.commodity_id)}</span>
                  <DeltaText value={d.contribution} kind="rupiah" className={toneClass(d.contribution, "light")} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <Pending />
        )}
      </Tile>

      <Tile variant="brand" span={2} className="flex min-h-48 flex-col justify-between">
        <p className="text-lg font-extrabold">cukup.</p>
      </Tile>

      <Tile variant="colored" color="green" className="flex flex-col justify-between gap-3">
        <h2 className="text-lg font-extrabold">Monthly re-price</h2>
        {movers && profile ? (
          <Island className="whitespace-normal!" dot tone="up">
            <DeltaText value={movers.market.total_impact} kind="rupiah" className={toneClass(movers.market.total_impact, "dark")} />{" "}
            vs {periodLabel("en", profile.periodPrev)}
          </Island>
        ) : (
          <Pending />
        )}
      </Tile>

      <Tile variant="colored" color="coral" className="flex flex-col justify-between gap-3">
        <h2 className="text-lg font-extrabold">Dapur</h2>
        {cookDish ? (
          <div>
            <p className="font-semibold">{cookDish.name_id}</p>
            <p className="text-2xl font-extrabold">
              <MoneyText value={cookDish.cost_now} />
            </p>
            <p className="text-sm">per family meal</p>
          </div>
        ) : (
          <Pending />
        )}
      </Tile>

      <Tile variant="colored" color="green" span={2} className="flex flex-col justify-between gap-3">
        <h2 className="text-xl font-extrabold">One-tap swaps</h2>
        {firstChange && plan ? (
          <>
            <p className="font-semibold">{firstChange.from_commodity && firstChange.to_commodity ? `${commodityName(firstChange.from_commodity)} \u2192 ${commodityName(firstChange.to_commodity)}` : "One ingredient swap"}</p>
            <Island className="whitespace-normal!" dot tone="save">
              <MoneyText value={firstChange.savings} mode="magnitude" className="text-save-on-dark" /> potential monthly savings
            </Island>
          </>
        ) : (
          <Pending />
        )}
      </Tile>

      <Tile variant="colored" color="graphite" className="flex flex-col justify-between gap-3">
        <h2 className="text-lg font-extrabold">Daftar</h2>
        <p className="text-sm">One needs list, not a cart.</p>
      </Tile>

      <Tile variant="colored" color="green" className="flex flex-col justify-between gap-3">
        <h2 className="text-lg font-extrabold">Tunda</h2>
        <p className="text-sm">7-day wait before buying.</p>
      </Tile>

      <Tile span={2} className="flex flex-col gap-2">
        <h2 className="text-lg font-extrabold">Barangku &amp; Jual</h2>
        <p className="text-sm text-ink-soft">Pass on what you no longer use. This is a simulation on your device.</p>
      </Tile>

      <Tile span={4} className="flex flex-col gap-2 opacity-70">
        <h2 className="text-lg font-extrabold">Coming soon</h2>
        <p className="text-sm text-ink-soft">Belanja, Stok Rumah, Tagihan.</p>
      </Tile>

      <Tile span={4} className="flex flex-col gap-3">
        <h2 className="text-lg font-extrabold">Every price has a source</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Badge source="official" />
          <Badge source="reference_estimate" />
          <Badge source="yours" />
        </div>
        <p className="text-sm text-ink-soft">
          Official price data, a reference estimate where none exists, or the price you enter. You always see which one.
        </p>
      </Tile>
    </BentoGrid>
  );
}
