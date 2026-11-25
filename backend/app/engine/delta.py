"""delta.py — Month-over-month recipe cost change and per-ingredient drivers.

No I/O, no framework imports, no floats.

Algorithm:
    contribution_i = line_cost_now_i − line_cost_prev_i
    Σ contribution_i = cost_now − cost_prev  (holds exactly: same rounded lines)
    change_bps = div_round_half_up(|Δ| * 10000, cost_prev) with sign applied
               = None when cost_prev == 0
"""
from __future__ import annotations

from dataclasses import dataclass

from app.engine.costing import RecipeCost
from app.engine.money import EngineValidationError, Rupiah, div_round_half_up


@dataclass(frozen=True)
class IngredientContribution:
    """Change in cost for one ingredient between two periods.

    Attributes:
        commodity_id: Ingredient identifier.
        cost_prev:    Line cost in the previous period (Rupiah).
        cost_now:     Line cost in the current period (Rupiah).
        contribution: cost_now - cost_prev (may be negative).
    """

    commodity_id: str
    cost_prev: Rupiah
    cost_now: Rupiah
    contribution: int  # signed Rupiah, may be negative


@dataclass(frozen=True)
class CostDelta:
    """Month-over-month cost change for one recipe.

    Attributes:
        recipe_id:     Matches Recipe.id.
        cost_prev:     Total recipe cost in previous period (Rupiah).
        cost_now:      Total recipe cost in current period (Rupiah).
        delta_rupiah:  cost_now - cost_prev (signed, may be negative).
        delta_bps:     Change in basis points (signed int), or None if cost_prev == 0.
                       = div_round_half_up(abs(delta_rupiah) * 10000, cost_prev)
                         with sign of delta_rupiah applied.
        drivers:       Tuple of IngredientContribution sorted by abs(contribution) desc,
                       then commodity_id asc. Sum of contributions == delta_rupiah exactly.
    """

    recipe_id: str
    cost_prev: Rupiah
    cost_now: Rupiah
    delta_rupiah: int  # signed
    delta_bps: int | None  # None when cost_prev == 0
    drivers: tuple[IngredientContribution, ...]


def rank_deltas(deltas: tuple[CostDelta, ...] | list[CostDelta]) -> tuple[CostDelta, ...]:
    """Order dish cost changes for the "Bulan ini" list.

    Args:
        deltas: CostDelta values (one per dish; Rupiah and basis points as in CostDelta).

    Returns:
        A permutation of `deltas` ordered by delta_bps descending (largest increase first,
        largest decrease last), dishes with undefined delta_bps (previous cost zero) after all
        dishes with a defined one, ties broken by recipe_id ascending.
    """
    return tuple(
        sorted(
            deltas,
            key=lambda d: (
                d.delta_bps is None,
                0 if d.delta_bps is None else -d.delta_bps,
                d.recipe_id,
            ),
        )
    )


def compare(cost_prev: RecipeCost, cost_now: RecipeCost) -> CostDelta:
    """Compare two RecipeCost snapshots and return drivers.

    Args:
        cost_prev: RecipeCost from the earlier period (Rupiah totals and per-line costs).
        cost_now:  RecipeCost from the later period (same recipe, same household).

    Returns:
        CostDelta with drivers whose sum equals delta_rupiah exactly.

    Raises:
        EngineValidationError: If recipe_ids differ.
    """
    if cost_prev.recipe_id != cost_now.recipe_id:
        raise EngineValidationError(
            f"compare: recipe_ids must match, got "
            f"'{cost_prev.recipe_id}' vs '{cost_now.recipe_id}'"
        )

    # Build {commodity_id: cost} dicts for each snapshot.
    prev_map: dict[str, int] = {lc.commodity_id: lc.cost for lc in cost_prev.lines}
    now_map: dict[str, int] = {lc.commodity_id: lc.cost for lc in cost_now.lines}

    # Union of all commodity ids across both periods.
    all_ids = set(prev_map) | set(now_map)

    drivers_list: list[IngredientContribution] = []
    for cid in all_ids:
        c_prev = prev_map.get(cid, 0)
        c_now = now_map.get(cid, 0)
        contrib = c_now - c_prev
        drivers_list.append(
            IngredientContribution(
                commodity_id=cid,
                cost_prev=c_prev,
                cost_now=c_now,
                contribution=contrib,
            )
        )

    # Sort: abs(contribution) descending, then commodity_id ascending (stable tie-break).
    drivers_list.sort(key=lambda d: (-abs(d.contribution), d.commodity_id))
    drivers = tuple(drivers_list)

    delta_rupiah = cost_now.total - cost_prev.total

    # Verify reconciliation invariant.
    contrib_sum = sum(d.contribution for d in drivers)
    if contrib_sum != delta_rupiah:
        raise EngineValidationError(
            f"compare: sum of contributions {contrib_sum} != delta_rupiah {delta_rupiah}"
        )

    # Basis points: magnitude then sign.
    if cost_prev.total == 0:
        delta_bps = None
    else:
        magnitude = div_round_half_up(abs(delta_rupiah) * 10_000, cost_prev.total)
        delta_bps = magnitude if delta_rupiah >= 0 else -magnitude

    return CostDelta(
        recipe_id=cost_prev.recipe_id,
        cost_prev=cost_prev.total,
        cost_now=cost_now.total,
        delta_rupiah=delta_rupiah,
        delta_bps=delta_bps,
        drivers=drivers,
    )
