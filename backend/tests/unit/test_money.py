"""Unit tests for engine/money.py."""

import pytest

from app.engine.money import EngineValidationError, Rupiah, div_round_half_up


class TestRupiahAlias:
    def test_rupiah_is_int(self):
        assert Rupiah is int

    def test_rupiah_value_is_plain_int(self):
        amount: Rupiah = 46_000
        assert isinstance(amount, int)
        assert amount == 46_000


class TestDivRoundHalfUp:
    # --- exact half-way cases: must round UP ---
    def test_half_rounds_up_odd_denominator_1(self):
        # 1/2 = 0.5 → rounds up to 1
        assert div_round_half_up(1, 2) == 1

    def test_half_rounds_up_3_over_2(self):
        # 3/2 = 1.5 → rounds up to 2
        assert div_round_half_up(3, 2) == 2

    def test_half_rounds_up_5_over_2(self):
        # 5/2 = 2.5 → rounds up to 3
        assert div_round_half_up(5, 2) == 3

    # --- exact integer results ---
    def test_exact_even(self):
        # 4/2 = 2 exactly
        assert div_round_half_up(4, 2) == 2

    def test_exact_one(self):
        assert div_round_half_up(7, 7) == 1

    def test_zero_numerator(self):
        assert div_round_half_up(0, 5) == 0

    # --- round-down cases (fractional part < 0.5) ---
    def test_rounds_down_when_below_half(self):
        # 7/3 = 2.333… → rounds down to 2
        assert div_round_half_up(7, 3) == 2

    def test_rounds_down_1_over_3(self):
        # 1/3 = 0.333… → 0
        assert div_round_half_up(1, 3) == 0

    # --- round-up cases (fractional part > 0.5) ---
    def test_rounds_up_when_above_half(self):
        # 8/3 = 2.666… → rounds up to 3
        assert div_round_half_up(8, 3) == 3

    def test_rounds_up_2_over_3(self):
        # 2/3 = 0.666… → 1
        assert div_round_half_up(2, 3) == 1

    # --- design.md worked example ---
    def test_design_example_cabai_rawit(self):
        # Cabai rawit 10 g at Rp 103 500/kg, 1 adult (portion_factor = 1000)
        # div_round_half_up(103500 × 10 × 1000, 1000 × 1000) = 1035
        assert div_round_half_up(1_035_000_000, 1_000_000) == 1_035

    def test_design_example_bawang_merah(self):
        # Bawang merah 30 g at Rp 42 000/kg, 1 adult
        # div_round_half_up(42000 × 30 × 1000, 1 000 000) = 1260
        assert div_round_half_up(1_260_000_000, 1_000_000) == 1_260

    def test_design_example_cabai_3000_portion(self):
        # Same cabai at portion_factor 3000 (2 adults + 2 children at 500‰)
        # div_round_half_up(103500 × 10 × 3000, 1 000 000) = 3105 = exactly 3 × 1035
        assert div_round_half_up(3_105_000_000, 1_000_000) == 3_105

    # --- large values ---
    def test_large_values(self):
        # Sanity check: a Rp 1 000 000/kg ingredient, 500 g portion
        # div_round_half_up(1_000_000 × 500 × 1000, 1_000_000) = 500_000
        assert div_round_half_up(500_000_000_000, 1_000_000) == 500_000

    def test_denominator_one(self):
        assert div_round_half_up(999, 1) == 999


class TestEngineValidationError:
    def test_negative_numerator_raises(self):
        with pytest.raises(EngineValidationError, match="numerator"):
            div_round_half_up(-1, 10)

    def test_zero_denominator_raises(self):
        with pytest.raises(EngineValidationError, match="denominator"):
            div_round_half_up(10, 0)

    def test_negative_denominator_raises(self):
        with pytest.raises(EngineValidationError, match="denominator"):
            div_round_half_up(10, -5)

    def test_both_negative_raises(self):
        # numerator checked first
        with pytest.raises(EngineValidationError, match="numerator"):
            div_round_half_up(-10, -5)

    def test_engine_validation_error_is_exception(self):
        assert issubclass(EngineValidationError, Exception)

    def test_error_message_contains_bad_value(self):
        with pytest.raises(EngineValidationError, match="-7"):
            div_round_half_up(-7, 3)
