"""Property-based tests for delta.py.

P4: Σ contributions == cost_now − cost_prev  (reconciliation property).
    Also tests the zero-previous-cost path: delta_bps is None when cost_prev == 0.

All tests use @settings(max_examples=100) to keep total suite under 2 minutes on Windows.

Validates: Requirements 5.1, 5.2, 5.3, 5.4
"""

from __future__ import annotations

from hypothesis import given, settings
from hypothesis import strategies as st

from app.engine.costing import LineCost, RecipeCost
from app.engine.delta import compare

# ---------------------------------------------------------------------------
# Strategies — build synthetic RecipeCost objects directly (no I/O, no full
# recipe_cost pipeline) so the property is fast and focused.
# ---------------------------------------------------------------------------

# Commodity ids: short lowercase ASCII strings, unique within a test case.
commodity_id_st = st.text(
    alphabet="abcdefghijklmnopqrstuvwxyz_",
    min_size=3,
    max_size=16,
)

# A line cost: (commodity_id, cost_prev, cost_now).
# cost values are non-negative Rupiah ints up to a realistic ceiling.
line_data_st = st.tuples(
    commodity_id_st,
    st.integers(min_value=0, max_value=999_999),  # cost_prev
    st.integers(min_value=0, max_value=999_999),  # cost_now
)


def build_recipe_costs(
    recipe_id: str,
    portion_factor: int,
    lines: list[tuple[str, int, int]],
) -> tuple[RecipeCost, RecipeCost]:
    """Build a (prev, now) pair of RecipeCost objects from raw line data.

    Deduplicates by commodity_id (last write wins, keeping the list simple).
    """
    seen: dict[str, tuple[int, int]] = {}
    for cid, cp, cn in lines:
        seen[cid] = (cp, cn)

    prev_lines: list[LineCost] = []
    now_lines: list[LineCost] = []

    for cid, (cp, cn) in seen.items():
        # LineCost fields: commodity_id, qty_base, price_per_ref_unit, cost, source_tag, is_stale
        prev_lines.append(
            LineCost(
                commodity_id=cid,
                qty_base=1,
                price_per_ref_unit=cp,
                cost=cp,
                source_tag="snapshot",
                is_stale=False,
            )
        )
        now_lines.append(
            LineCost(
                commodity_id=cid,
                qty_base=1,
                price_per_ref_unit=cn,
                cost=cn,
                source_tag="snapshot",
                is_stale=False,
            )
        )

    cost_prev = RecipeCost(
        recipe_id=recipe_id,
        portion_factor_permille=portion_factor,
        lines=tuple(prev_lines),
        total=sum(lc.cost for lc in prev_lines),
    )
    cost_now = RecipeCost(
        recipe_id=recipe_id,
        portion_factor_permille=portion_factor,
        lines=tuple(now_lines),
        total=sum(lc.cost for lc in now_lines),
    )
    return cost_prev, cost_now


# ---------------------------------------------------------------------------
# P4: Σ contributions == cost_now − cost_prev
# ---------------------------------------------------------------------------


@given(
    lines=st.lists(line_data_st, min_size=1, max_size=8),
    portion_factor=st.integers(min_value=1, max_value=10_000),
)
@settings(max_examples=100)
def test_p4_contributions_sum_equals_delta(
    lines: list[tuple[str, int, int]],
    portion_factor: int,
) -> None:
    """P4: sum(d.contribution for d in drivers) == cost_now - cost_prev exactly.

    Validates: Requirements 5.1, 5.2
    """
    cost_prev, cost_now = build_recipe_costs("test_recipe", portion_factor, lines)
    result = compare(cost_prev, cost_now)

    assert sum(d.contribution for d in result.drivers) == result.delta_rupiah
    assert result.delta_rupiah == result.cost_now - result.cost_prev


@given(
    lines=st.lists(line_data_st, min_size=1, max_size=8),
    portion_factor=st.integers(min_value=1, max_value=10_000),
)
@settings(max_examples=100)
def test_p4_zero_prev_cost_gives_none_bps(
    lines: list[tuple[str, int, int]],
    portion_factor: int,
) -> None:
    """When cost_prev == 0, delta_bps must be None (division by zero is undefined).

    Validates: Requirements 5.3
    """
    # Force cost_prev to 0 by zeroing all prev costs.
    zero_lines = [(cid, 0, cn) for cid, _cp, cn in lines]
    cost_prev, cost_now = build_recipe_costs("test_recipe", portion_factor, zero_lines)

    # Only proceed if the totals confirm zero prev (deduplication may change count but not values).
    assert cost_prev.total == 0

    result = compare(cost_prev, cost_now)
    assert result.delta_bps is None


@given(
    lines=st.lists(
        st.tuples(
            commodity_id_st,
            st.integers(min_value=1, max_value=999_999),  # cost_prev > 0
            st.integers(min_value=0, max_value=999_999),  # cost_now
        ),
        min_size=1,
        max_size=8,
    ),
    portion_factor=st.integers(min_value=1, max_value=10_000),
)
@settings(max_examples=100)
def test_p4_nonzero_prev_cost_gives_int_bps(
    lines: list[tuple[str, int, int]],
    portion_factor: int,
) -> None:
    """When cost_prev > 0, delta_bps is an int (not None).

    Validates: Requirements 5.3
    """
    cost_prev, cost_now = build_recipe_costs("test_recipe", portion_factor, lines)
    # cost_prev.total > 0 because all prev costs are >=1 and there is at least one line.
    assert cost_prev.total > 0

    result = compare(cost_prev, cost_now)
    assert result.delta_bps is not None
    assert isinstance(result.delta_bps, int)
