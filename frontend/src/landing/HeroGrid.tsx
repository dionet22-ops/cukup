/** The nine bento tiles of the landing page (bento-ui Requirements 6.2 to 6.4). */

import { BentoGrid } from "../components/bento/BentoGrid";
import { Island } from "../components/bento/Island";
import { Tile } from "../components/bento/Tile";
import { DeltaText, HoursText, MoneyText } from "../components/money";
import { Badge } from "../components/SourceBadge";
import { periodLabel } from "../i18n";
import { direction } from "../lib/money";
import { Pending, toneClass } from "./parts";
import type { LandingData } from "./useLandingData";

export function HeroGrid({ data }: { data: LandingData }) {
  const { profile, movers, plan, topDish, delta, room, hours, commodities } = data;
  const commodityName = (id: string) => commodities.find((c) => c.id === id)?.name_en ?? id;
  const topMover = movers?.market.movers[0] ?? null;
  const firstChange = plan?.plan.changes[0] ?? null;
  const drivers = delta?.delta.drivers.slice(0, 3) ?? [];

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
        <h2 className="text-lg font-extrabold">Market Radar</h2>
        {topMover ? (
          <Island className="whitespace-normal!" dot tone={direction(topMover.impact) === "down" ? "save" : "up"}>
            {commodityName(topMover.commodity_id)}
            {topMover.delta_bps ? (
              <>
                {" "}
                <DeltaText value={topMover.delta_bps} kind="percent" className={toneClass(topMover.delta_bps, "dark")} />
              </>
            ) : null}
          </Island>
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
        <h2 className="text-lg font-extrabold">Tunda Dulu</h2>
        <p className="text-4xl font-extrabold">
          {hours ? (
            <>
              <HoursText value={hours.hours_rounded} /> h
            </>
          ) : (
            <Pending />
          )}
        </p>
        <p className="text-sm">of work for a wishlist item</p>
      </Tile>

      <Tile variant="colored" color="green" className="flex flex-col justify-between gap-3">
        <h2 className="text-lg font-extrabold">Dompet</h2>
        {room ? (
          <Island className="whitespace-normal!" dot tone="save">
            <MoneyText value={room.breathing_room.remaining} /> free
          </Island>
        ) : (
          <Pending />
        )}
        <p className="text-sm">money left after the plan</p>
      </Tile>

      <Tile span={2} className="flex flex-col gap-2">
        <h2 className="text-lg font-extrabold">Install on your phone</h2>
        <p className="text-sm text-ink-soft">Cukup is a PWA. Add it to your home screen and open it at the market, one-handed.</p>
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
