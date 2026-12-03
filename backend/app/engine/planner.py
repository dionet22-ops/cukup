"""planner.py — Monthly meal plan with deterministic greedy cost reduction.

No I/O, no framework imports, no floats.

Algorithm summary:
1. Build baseline by rotating favorites (sorted by id) with max_per_week enforcement.
2. If baseline_total <= budget → return as-is with no changes.
3. Build candidate actions (ingredient swaps + dish replacements) from the baseline.
4. Filter to savings > 0 only.
5. Sort by (-savings_per_disruption, disruption, action_id).
6. Apply greedily until total <= budget or actions exhausted.

Prefix-monotone guarantee (P8): action order is fixed; only the stopping point
depends on budget. A higher budget always produces a prefix of the lower budget's
change list.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import ClassVar, NamedTuple

from app.engine.costing import recipe_cost
from app.engine.money import EngineValidationError, Rupiah, div_round_half_up
from app.engine.prices import PriceResolver
from app.engine.swaps import evaluate
from app.engine.units import (
    REFERENCE_SIZE,
    Commodity,
    Household,
    Recipe,
    SwapRule,
)

# ---------------------------------------------------------------------------
# Input dataclasses
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class StapleSetting:
    """A daily staple ingredient (e.g. rice) added to every day's cost.

    Attributes:
        commodity_id:               Identifier.
        qty_base_per_portion_per_day: Base-unit quantity per adult portion per day.
    """

    commodity_id: str
    qty_base_per_portion_per_day: int


@dataclass(frozen=True)
class PlanRequest:
    """Input for the planner.

    Attributes:
        household:        Household for portion scaling.
        favorites:        Recipes available for rotation (must be non-empty).
        swap_rules:       SwapRules to consider for ingredient swaps.
        commodities:      Commodity catalogue.
        resolver:         PriceResolver.
        budget:           Monthly food budget (Rupiah).
        days:             Number of days in the planning period (e.g. 30).
        slots_per_day:    Meal slots per day (e.g. 2 for lunch + dinner).
        max_per_week:     Max occurrences of any single recipe in a 7-day window (e.g. 3).
        staples:          Daily staple settings (tuple, may be empty).
    """

    household: Household
    favorites: tuple[Recipe, ...]
    swap_rules: tuple[SwapRule, ...]
    commodities: dict[str, Commodity]
    resolver: PriceResolver
    budget: Rupiah
    days: int
    slots_per_day: int
    max_per_week: int
    staples: tuple[StapleSetting, ...]


# ---------------------------------------------------------------------------
# Output dataclasses
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class SlotAssignment:
    """One meal slot in the plan.

    Attributes:
        slot_index: 0-based index.
        day:        0-based day number.
        recipe_id:  Recipe assigned to this slot.
        cost:       Rupiah cost for this household.
        swap_rule_id: SwapRule.id of the ingredient swap applied to this slot,
                    or None (no swap, or the slot was replaced).
    """

    slot_index: int
    day: int
    recipe_id: str
    cost: Rupiah
    swap_rule_id: str | None = None


@dataclass(frozen=True)
class AppliedChange:
    """A change applied to bring the plan within budget.

    Attributes:
        action_id:      Stable string: "swap:<recipe_id>:<rule_id>" or
                        "replace:<slot_index>:<recipe_id>".
        kind:           "swap" or "replace".
        savings:        Rupiah saved by this action.
        disruption:     1 for swap, 2 for replace.
        description_id: Human-readable description in Bahasa Indonesia.
        description_en: Human-readable description in English.
        recipe_id:      Recipe the change applies to (swap: the swapped recipe;
                        replace: the recipe removed from the slot).
        from_commodity: Swap only: commodity replaced.
        to_commodity:   Swap only: commodity substituted in.
        rule_id:        Swap only: SwapRule.id.
        slot_index:     Replace only: 0-based slot index.
        replacement_recipe_id: Replace only: recipe placed in the slot.
        affected_meals: Number of meal slots the change touches (int, count).
        first_day:      0-based plan day of the first affected slot (None if none).
        last_day:       0-based plan day of the last affected slot (None if none).
    """

    action_id: str
    kind: str
    savings: Rupiah
    disruption: int
    description_id: str
    description_en: str
    recipe_id: str | None = None
    from_commodity: str | None = None
    to_commodity: str | None = None
    rule_id: str | None = None
    slot_index: int | None = None
    replacement_recipe_id: str | None = None
    affected_meals: int = 0
    first_day: int | None = None
    last_day: int | None = None


@dataclass(frozen=True)
class MonthPlan:
    """Result of the planner.

    Attributes:
        slots:     All slot assignments (len = days * slots_per_day).
        changes:   Applied changes (empty if baseline was within budget).
        total:     Total plan cost = sum(slot costs) + staple_cost_per_day * days.
        feasible:  True if total <= budget after all changes.
        shortfall: total - budget if not feasible, else 0.
        budget:    The budget passed in (the "lauk & sayur" envelope).
        baseline_total: Plan cost before any change (Rupiah).
                   Invariant: total == baseline_total - sum(change.savings).
    """

    slots: tuple[SlotAssignment, ...]
    changes: tuple[AppliedChange, ...]
    total: Rupiah
    feasible: bool
    shortfall: Rupiah
    budget: Rupiah
    baseline_total: Rupiah

    # Computed properties included by serialize.to_plain.
    SERIALIZE_PROPERTIES: ClassVar[tuple[str, ...]] = ("total_savings",)

    @property
    def total_savings(self) -> Rupiah:
        """Sum of savings of all applied changes (Rupiah).

        Equals baseline_total - total.
        """
        return sum(change.savings for change in self.changes)


# ---------------------------------------------------------------------------
# Internal candidate action structure
# ---------------------------------------------------------------------------


class _CandidateAction(NamedTuple):
    """Internal representation of a candidate action before greedy application."""

    action_id: str
    kind: str  # "swap" or "replace"
    savings: Rupiah
    disruption: int
    sort_key: tuple  # (-savings_per_disruption, disruption, action_id)
    description_id: str
    description_en: str
    # For swap: (recipe_id, rule_id, cost_after_per_slot) used at application time
    # For replace: (slot_index, replacement_recipe_id, slot_cost_after) used at application time
    extra: object  # dict with action-specific data


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _portion_factor(household: Household) -> int:
    """Compute portion_factor_permille for a household."""
    return household.adults * 1000 + household.children * household.child_factor_permille


def _build_baseline(
    request: PlanRequest,
    sorted_favorites: list[Recipe],
    recipe_costs: dict[str, Rupiah],
) -> list[SlotAssignment]:
    """Fill all slots by rotating favorites with max_per_week cap.

    Args:
        request:          PlanRequest (uses days, slots_per_day, max_per_week).
        sorted_favorites: Favorites sorted by id.
        recipe_costs:     Pre-computed cost per recipe (by recipe.id).

    Returns:
        List of SlotAssignment, length = days * slots_per_day.
    """
    total_slots = request.days * request.slots_per_day
    n = len(sorted_favorites)
    slots: list[SlotAssignment] = []

    # week_counts[week_index][recipe_id] = count of that recipe in that week so far
    week_counts: list[dict[str, int]] = []

    rotation_index = 0  # next candidate from the sorted list (mod n)

    for slot_i in range(total_slots):
        day = slot_i // request.slots_per_day
        week = slot_i // (7 * request.slots_per_day)

        # Extend week_counts if needed
        while len(week_counts) <= week:
            week_counts.append({})

        counts = week_counts[week]

        # Find the next recipe in rotation that doesn't exceed max_per_week.
        # Start from rotation_index, try all n favorites.
        assigned_recipe: Recipe | None = None
        for attempt in range(n):
            candidate = sorted_favorites[(rotation_index + attempt) % n]
            if counts.get(candidate.id, 0) < request.max_per_week:
                assigned_recipe = candidate
                # Advance rotation_index past this candidate for the next slot.
                # We used candidate at position (rotation_index + attempt) % n,
                # so next rotation starts at (rotation_index + attempt + 1) % n.
                rotation_index = (rotation_index + attempt + 1) % n
                break

        if assigned_recipe is None:
            # All favorites exceed the cap — use the one with the fewest occurrences
            # (tie-break: sort by id).
            min_count = min(counts.get(r.id, 0) for r in sorted_favorites)
            candidates_at_min = [r for r in sorted_favorites if counts.get(r.id, 0) == min_count]
            assigned_recipe = candidates_at_min[0]  # already sorted by id
            # Don't advance rotation_index in fallback (use it as-is for next slot)

        counts[assigned_recipe.id] = counts.get(assigned_recipe.id, 0) + 1

        slots.append(
            SlotAssignment(
                slot_index=slot_i,
                day=day,
                recipe_id=assigned_recipe.id,
                cost=recipe_costs[assigned_recipe.id],
            )
        )

    return slots


def _compute_staple_cost_per_day(
    request: PlanRequest,
) -> Rupiah:
    """Compute daily staple cost for the household.

    Args:
        request: PlanRequest (uses household, staples, commodities, resolver).

    Returns:
        Total daily staple cost in Rupiah, or 0 if staples is empty.
    """
    if not request.staples:
        return 0

    portion_factor_permille = _portion_factor(request.household)
    daily_cost = 0

    for staple in request.staples:
        commodity = request.commodities[staple.commodity_id]
        resolved = request.resolver.resolve(staple.commodity_id)
        ref_size = REFERENCE_SIZE[commodity.base_unit]
        cost = div_round_half_up(
            resolved.price_per_ref_unit
            * staple.qty_base_per_portion_per_day
            * portion_factor_permille,
            ref_size * 1000,
        )
        daily_cost += cost

    return daily_cost


def _build_swap_candidates(
    request: PlanRequest,
    slots: list[SlotAssignment],
    recipe_costs: dict[str, Rupiah],
) -> list[_CandidateAction]:
    """Build ingredient_swap candidate actions from baseline slots.

    For each (recipe, rule) pair with positive savings: one action covering
    ALL occurrences of that recipe in baseline.
    """
    candidates: list[_CandidateAction] = []

    # Count occurrences of each recipe in baseline
    recipe_occurrences: dict[str, int] = {}
    for slot in slots:
        recipe_occurrences[slot.recipe_id] = recipe_occurrences.get(slot.recipe_id, 0) + 1

    # Build recipe lookup
    recipe_map = {r.id: r for r in request.favorites}

    for recipe_id, occurrences in recipe_occurrences.items():
        recipe = recipe_map[recipe_id]
        for rule in request.swap_rules:
            swap_result = evaluate(
                recipe,
                rule,
                request.household,
                request.commodities,
                request.resolver,
            )
            if swap_result is None:
                continue

            # savings per occurrence already in SwapResult.savings
            total_savings = swap_result.savings * occurrences
            if total_savings <= 0:
                continue

            action_id = f"swap:{recipe_id}:{rule.id}"
            disruption = 1
            savings_per_disruption = div_round_half_up(total_savings * 1000, disruption)
            sort_key = (-savings_per_disruption, disruption, action_id)

            # cost_after_per_slot: original cost minus per-occurrence savings
            cost_after_per_slot = recipe_costs[recipe_id] - swap_result.savings

            candidates.append(
                _CandidateAction(
                    action_id=action_id,
                    kind="swap",
                    savings=total_savings,
                    disruption=disruption,
                    sort_key=sort_key,
                    # Human names, never raw ids (they reach the UI as-is).
                    description_id=(
                        f"Ganti {_commodity_name(request, swap_result.from_commodity, 'id')} "
                        f"dengan {_commodity_name(request, swap_result.to_commodity, 'id')} "
                        f"dalam {recipe.name_id}"
                    ),
                    description_en=(
                        f"Swap {_commodity_name(request, swap_result.from_commodity, 'en')} "
                        f"with {_commodity_name(request, swap_result.to_commodity, 'en')} "
                        f"in {recipe.name_en}"
                    ),
                    extra={
                        "recipe_id": recipe_id,
                        "rule_id": rule.id,
                        "from_commodity": swap_result.from_commodity,
                        "to_commodity": swap_result.to_commodity,
                        "cost_after_per_slot": cost_after_per_slot,
                    },
                )
            )

    return candidates


def _build_replace_candidates(
    request: PlanRequest,
    slots: list[SlotAssignment],
    recipe_costs: dict[str, Rupiah],
    week_counts_per_slot: list[tuple[int, dict[str, int]]],
) -> list[_CandidateAction]:
    """Build dish_replace candidate actions from baseline slots.

    For each slot, consider cheaper favorites with the same/compatible protein_tag
    that would not violate max_per_week.
    """
    candidates: list[_CandidateAction] = []
    recipe_map = {r.id: r for r in request.favorites}

    for slot in slots:
        current_recipe = recipe_map[slot.recipe_id]
        current_cost = slot.cost

        _, week_count = week_counts_per_slot[slot.slot_index]

        for candidate_recipe in request.favorites:
            if candidate_recipe.id == slot.recipe_id:
                continue

            # Protein compatibility: animal→animal, plant→plant, none→none,
            # or current is "none" which can be replaced by anything.
            current_pt = current_recipe.protein_tag
            candidate_pt = candidate_recipe.protein_tag
            if current_pt != "none":
                if current_pt != candidate_pt:
                    continue

            # Would not exceed max_per_week in this 7-day window?
            # The replacement adds 1 more occurrence of candidate_recipe in this week
            # (and removes 1 occurrence of current_recipe, but we check candidate's count).
            current_count_in_week = week_count.get(candidate_recipe.id, 0)
            if current_count_in_week >= request.max_per_week:
                continue

            # Must be cheaper
            replacement_cost = recipe_costs[candidate_recipe.id]
            if replacement_cost >= current_cost:
                continue

            slot_savings = current_cost - replacement_cost
            if slot_savings <= 0:
                continue

            action_id = f"replace:{slot.slot_index}:{candidate_recipe.id}"
            disruption = 2
            savings_per_disruption = div_round_half_up(slot_savings * 1000, disruption)
            sort_key = (-savings_per_disruption, disruption, action_id)

            candidates.append(
                _CandidateAction(
                    action_id=action_id,
                    kind="replace",
                    savings=slot_savings,
                    disruption=disruption,
                    sort_key=sort_key,
                    description_id=(
                        f"Ganti slot {slot.slot_index}: {current_recipe.name_id} "
                        f"→ {candidate_recipe.name_id}"
                    ),
                    description_en=(
                        f"Replace slot {slot.slot_index}: {current_recipe.name_en} "
                        f"→ {candidate_recipe.name_en}"
                    ),
                    extra={
                        "slot_index": slot.slot_index,
                        "replacement_recipe_id": candidate_recipe.id,
                        "slot_cost_after": replacement_cost,
                    },
                )
            )

    return candidates


# ---------------------------------------------------------------------------
# Main function
# ---------------------------------------------------------------------------



def _commodity_name(request: PlanRequest, commodity_id: str, lang: str) -> str:
    """Lower-case display name of a commodity for descriptions; falls back to the id."""
    commodity = request.commodities.get(commodity_id)
    if commodity is None:
        return commodity_id
    name = commodity.name_en if lang == "en" else commodity.name_id
    return name.lower() if name else commodity_id

def plan(request: PlanRequest) -> MonthPlan:
    """Build a monthly meal plan within budget using deterministic greedy changes.

    See design.md for the full algorithm. Summary:
    1. Build baseline by rotating favorites (sorted by id) with max_per_week cap.
    2. If baseline_total <= budget, return as-is with no changes.
    3. Build candidate actions (ingredient swaps + dish replacements), filter savings>0.
    4. Sort by (-savings_per_disruption, disruption, action_id).
    5. Apply greedily until within budget or exhausted.

    Args:
        request: PlanRequest with all planning inputs.

    Returns:
        MonthPlan with slots, applied changes, total, feasibility, shortfall.

    Raises:
        EngineValidationError: If favorites is empty or days/slots_per_day <= 0.
    """
    # --- Validate inputs ---
    if not request.favorites:
        raise EngineValidationError("plan: favorites must be non-empty")
    if request.days <= 0:
        raise EngineValidationError(f"plan: days must be positive, got {request.days}")
    if request.slots_per_day <= 0:
        raise EngineValidationError(
            f"plan: slots_per_day must be positive, got {request.slots_per_day}"
        )

    # --- Sort favorites by id (deterministic rotation) ---
    sorted_favorites = sorted(request.favorites, key=lambda r: r.id)

    # --- Pre-compute recipe costs ---
    recipe_costs: dict[str, Rupiah] = {}
    for recipe in sorted_favorites:
        rc = recipe_cost(recipe, request.household, request.commodities, request.resolver)
        recipe_costs[recipe.id] = rc.total

    # --- Build baseline slots ---
    slots = _build_baseline(request, sorted_favorites, recipe_costs)

    # --- Compute staple cost per day ---
    daily_staple_cost = _compute_staple_cost_per_day(request)

    # --- Compute baseline total ---
    baseline_total: Rupiah = sum(s.cost for s in slots) + daily_staple_cost * request.days

    # --- Early return: baseline within budget ---
    if baseline_total <= request.budget:
        return MonthPlan(
            slots=tuple(slots),
            changes=(),
            total=baseline_total,
            feasible=True,
            shortfall=0,
            budget=request.budget,
            baseline_total=baseline_total,
        )

    # --- Build week_counts for replace candidates ---
    # week_counts_per_slot[slot_index] = (week_index, dict[recipe_id, count_in_week])
    # We rebuild the week counts as a snapshot of what baseline produced.
    week_counts_snapshot: list[dict[str, int]] = []
    for _ in range(request.days * request.slots_per_day):
        week_counts_snapshot.append({})

    temp_week_counts: list[dict[str, int]] = []
    for slot in slots:
        week = slot.slot_index // (7 * request.slots_per_day)
        while len(temp_week_counts) <= week:
            temp_week_counts.append({})
        counts = temp_week_counts[week]
        counts[slot.recipe_id] = counts.get(slot.recipe_id, 0) + 1
        week_counts_snapshot[slot.slot_index] = dict(counts)

    # week_counts_per_slot_tuples: for each slot, (week_index, counts_at_that_point)
    week_counts_per_slot_tuples: list[tuple[int, dict[str, int]]] = []
    for slot in slots:
        week = slot.slot_index // (7 * request.slots_per_day)
        week_counts_per_slot_tuples.append((week, week_counts_snapshot[slot.slot_index]))

    # --- Build all candidate actions ---
    swap_candidates = _build_swap_candidates(request, slots, recipe_costs)
    replace_candidates = _build_replace_candidates(
        request, slots, recipe_costs, week_counts_per_slot_tuples
    )

    all_candidates = swap_candidates + replace_candidates
    all_candidates.sort(key=lambda c: c.sort_key)

    # --- Greedy application ---
    running_total = baseline_total
    applied_changes: list[AppliedChange] = []
    applied_swap_recipes: set[str] = set()  # recipe_ids with an applied swap
    applied_replace_slots: set[int] = set()  # slot_indices with an applied replace

    # Mutable slot list (we update costs during application)
    mutable_slots = list(slots)

    for candidate in all_candidates:
        if running_total <= request.budget:
            break

        if candidate.savings <= 0:
            continue

        extra = candidate.extra

        if candidate.kind == "swap":
            recipe_id = extra["recipe_id"]
            if recipe_id in applied_swap_recipes:
                continue  # conflict: already swapped this recipe

            cost_after_per_slot = extra["cost_after_per_slot"]

            # Apply: update all slots that have this recipe_id,
            # but skip slots that have already been replaced.
            actual_savings = 0
            touched_days: list[int] = []
            for i, slot in enumerate(mutable_slots):
                if slot.recipe_id == recipe_id and slot.slot_index not in applied_replace_slots:
                    actual_savings += slot.cost - cost_after_per_slot
                    touched_days.append(slot.day)
                    mutable_slots[i] = SlotAssignment(
                        slot_index=slot.slot_index,
                        day=slot.day,
                        recipe_id=slot.recipe_id,
                        cost=cost_after_per_slot,
                        swap_rule_id=extra["rule_id"],
                    )

            if actual_savings <= 0:
                continue

            running_total -= actual_savings
            applied_swap_recipes.add(recipe_id)
            applied_changes.append(
                AppliedChange(
                    action_id=candidate.action_id,
                    kind="swap",
                    savings=actual_savings,
                    disruption=candidate.disruption,
                    description_id=candidate.description_id,
                    description_en=candidate.description_en,
                    recipe_id=recipe_id,
                    from_commodity=extra["from_commodity"],
                    to_commodity=extra["to_commodity"],
                    rule_id=extra["rule_id"],
                    affected_meals=len(touched_days),
                    first_day=min(touched_days),
                    last_day=max(touched_days),
                )
            )

        elif candidate.kind == "replace":
            slot_index = extra["slot_index"]
            if slot_index in applied_replace_slots:
                continue  # conflict: already replaced this slot

            slot_cost_after = extra["slot_cost_after"]
            replacement_recipe_id = extra["replacement_recipe_id"]

            current_slot = mutable_slots[slot_index]
            actual_savings = current_slot.cost - slot_cost_after
            if actual_savings <= 0:
                continue

            mutable_slots[slot_index] = SlotAssignment(
                slot_index=slot_index,
                day=current_slot.day,
                recipe_id=replacement_recipe_id,
                cost=slot_cost_after,
            )

            running_total -= actual_savings
            applied_replace_slots.add(slot_index)
            applied_changes.append(
                AppliedChange(
                    action_id=candidate.action_id,
                    kind="replace",
                    savings=actual_savings,
                    disruption=candidate.disruption,
                    description_id=candidate.description_id,
                    description_en=candidate.description_en,
                    recipe_id=current_slot.recipe_id,
                    slot_index=slot_index,
                    replacement_recipe_id=replacement_recipe_id,
                    affected_meals=1,
                    first_day=current_slot.day,
                    last_day=current_slot.day,
                )
            )

    # --- Determine feasibility ---
    final_total = running_total
    feasible = final_total <= request.budget
    shortfall = (final_total - request.budget) if not feasible else 0

    return MonthPlan(
        slots=tuple(mutable_slots),
        changes=tuple(applied_changes),
        total=final_total,
        feasible=feasible,
        shortfall=shortfall,
        budget=request.budget,
        baseline_total=baseline_total,
    )
