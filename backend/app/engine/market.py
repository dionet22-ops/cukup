"""market.py — Price movers for the household's menu (Radar Pasar).

No I/O, no framework imports, no floats.

Algorithm (Req 12):
    1. Collect commodity ids used in the household's favorite recipes.
    2. For each commodity, resolve its price with the previous-period and current-period
       resolvers. A commodity that cannot be resolved in one or both periods is omitted from
       `movers` and reported in `missing`, naming which period(s) lacked it.
    3. plan_qty_base = Σ qty_base of that commodity over the plan's slots (one recipe
       occurrence per slot).
    4. cost_x = div_round_half_up(price_x * plan_qty_base * portion_factor_permille,
                                  REFERENCE_SIZE[unit] * 1000)   for x in {prev, now}
       impact = cost_now - cost_prev   (signed rupiah on the plan, rounded once per period)
    5. Sort by abs(impact) desc, then commodity_id asc.

Impact is computed on the plan's slot recipes. Ingredient swaps applied by the planner are
not reflected in `plan_qty_base`; the radar shows the effect of price moves on the menu as
planned.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.engine.money import EngineValidationError, Rupiah, div_round_half_up
from app.engine.planner import SlotAssignment
from app.engine.prices import MissingPriceError, PriceResolver
from app.engine.units import REFERENCE_SIZE, Commodity, Household, Recipe

PERIOD_PREV = "prev"
PERIOD_NOW = "now"


@dataclass(frozen=True)
class MarketMover:
    """Price movement and plan impact for one commodity.

    Attributes:
        commodity_id:        Ingredient identifier.
        price_prev:          Rupiah per reference unit in the previous period.
        price_now:           Rupiah per reference unit in the current period.
        delta_rupiah:        price_now - price_prev (signed, Rupiah per reference unit).
        delta_bps:           Change in basis points (signed), None if price_prev == 0.
        plan_qty_base:       Total base-unit quantity of this commodity across plan slots.
        cost_prev:           Plan cost of the commodity at previous prices (Rupiah).
        cost_now:            Plan cost of the commodity at current prices (Rupiah).
        impact:              cost_now - cost_prev (signed Rupiah on the plan).
        source_tag_now:      Provenance of the current price.
        is_stale_now:        True if the current price is a stale reference estimate.
    """

    commodity_id: str
    price_prev: int
    price_now: int
    delta_rupiah: int
    delta_bps: int | None
    plan_qty_base: int
    cost_prev: Rupiah
    cost_now: Rupiah
    impact: int
    source_tag_now: str
    is_stale_now: bool


@dataclass(frozen=True)
class MissingCommodity:
    """A commodity omitted from the movers because a period had no price.

    Attributes:
        commodity_id: Ingredient identifier.
        missing_in:   Subset of ("prev", "now"), in that order, naming the lacking period(s).
    """

    commodity_id: str
    missing_in: tuple[str, ...]


@dataclass(frozen=True)
class MarketMovers:
    """Result of market_movers.

    Attributes:
        snapshot_prev_id: price_snapshot_id of the previous period.
        snapshot_now_id:  price_snapshot_id of the current period.
        movers:           Rows sorted by abs(impact) desc, then commodity_id asc.
        missing:          Omitted commodities sorted by commodity_id.
        total_impact:     Σ impact over movers (signed Rupiah).
    """

    snapshot_prev_id: str
    snapshot_now_id: str
    movers: tuple[MarketMover, ...]
    missing: tuple[MissingCommodity, ...]
    total_impact: int


def market_movers(
    snapshot_prev_id: str,
    snapshot_now_id: str,
    resolver_prev: PriceResolver,
    resolver_now: PriceResolver,
    favorites: tuple[Recipe, ...],
    plan_slots: tuple[SlotAssignment, ...],
    household: Household,
    commodities: dict[str, Commodity],
) -> MarketMovers:
    """Compare two periods' prices for the household's favorite ingredients.

    Args:
        snapshot_prev_id: Snapshot id for the previous period (echoed in the result).
        snapshot_now_id:  Snapshot id for the current period (echoed in the result).
        resolver_prev:    PriceResolver for the previous period (Rupiah per reference unit).
        resolver_now:     PriceResolver for the current period (Rupiah per reference unit).
        favorites:        Favorite recipes; their commodities define the result rows.
        plan_slots:       Slots of the current month plan (each names a recipe id).
        household:        Provides portion_factor_permille.
        commodities:      Commodity catalogue (base units).

    Returns:
        MarketMovers; see module docstring for the algorithm.

    Raises:
        EngineValidationError: If a plan slot names a recipe not in `favorites`, or a
            commodity is not in the catalogue.
    """
    recipe_map = {r.id: r for r in favorites}
    portion_factor_permille = (
        household.adults * 1000 + household.children * household.child_factor_permille
    )

    commodity_ids = sorted({line.commodity_id for r in favorites for line in r.lines})

    qty_map: dict[str, int] = {}
    for slot in plan_slots:
        if slot.recipe_id not in recipe_map:
            raise EngineValidationError(
                f"market_movers: plan slot {slot.slot_index} uses recipe "
                f"'{slot.recipe_id}' which is not in favorites"
            )
        for line in recipe_map[slot.recipe_id].lines:
            qty_map[line.commodity_id] = qty_map.get(line.commodity_id, 0) + line.qty_base

    movers: list[MarketMover] = []
    missing: list[MissingCommodity] = []

    for cid in commodity_ids:
        if cid not in commodities:
            raise EngineValidationError(f"market_movers: commodity '{cid}' not in catalogue")

        lacking: list[str] = []
        try:
            prev = resolver_prev.resolve(cid)
        except MissingPriceError:
            prev = None
            lacking.append(PERIOD_PREV)
        try:
            now = resolver_now.resolve(cid)
        except MissingPriceError:
            now = None
            lacking.append(PERIOD_NOW)

        if prev is None or now is None:
            missing.append(MissingCommodity(commodity_id=cid, missing_in=tuple(lacking)))
            continue

        qty = qty_map.get(cid, 0)
        denominator = REFERENCE_SIZE[commodities[cid].base_unit] * 1000
        cost_prev = div_round_half_up(
            prev.price_per_ref_unit * qty * portion_factor_permille, denominator
        )
        cost_now = div_round_half_up(
            now.price_per_ref_unit * qty * portion_factor_permille, denominator
        )

        delta = now.price_per_ref_unit - prev.price_per_ref_unit
        delta_bps: int | None
        if prev.price_per_ref_unit == 0:
            delta_bps = None
        else:
            magnitude = div_round_half_up(abs(delta) * 10_000, prev.price_per_ref_unit)
            delta_bps = magnitude if delta >= 0 else -magnitude

        movers.append(
            MarketMover(
                commodity_id=cid,
                price_prev=prev.price_per_ref_unit,
                price_now=now.price_per_ref_unit,
                delta_rupiah=delta,
                delta_bps=delta_bps,
                plan_qty_base=qty,
                cost_prev=cost_prev,
                cost_now=cost_now,
                impact=cost_now - cost_prev,
                source_tag_now=now.source_tag,
                is_stale_now=now.is_stale,
            )
        )

    movers.sort(key=lambda m: (-abs(m.impact), m.commodity_id))

    return MarketMovers(
        snapshot_prev_id=snapshot_prev_id,
        snapshot_now_id=snapshot_now_id,
        movers=tuple(movers),
        missing=tuple(missing),
        total_impact=sum(m.impact for m in movers),
    )
