"""Unit tests for serialize.py."""

import pytest

from app.engine.budget import budget_impact
from app.engine.money import EngineValidationError
from app.engine.serialize import canonical_bytes, canonical_json, to_plain


def test_dataclass_to_sorted_compact_json() -> None:
    text = canonical_json(budget_impact(3_250_000, 3_000_000))
    assert (
        text
        == '{"food_envelope":3000000,"over_by":250000,"plan_total":3250000,"remaining":-250000}'
    )


def test_key_order_independent() -> None:
    assert canonical_json({"b": 1, "a": [1, 2]}) == canonical_json({"a": [1, 2], "b": 1})


def test_tuples_become_arrays_and_none_is_null() -> None:
    assert canonical_json({"x": (1, None, "é")}) == '{"x":[1,null,"\\u00e9"]}'


def test_floats_rejected() -> None:
    with pytest.raises(EngineValidationError):
        canonical_json({"price": 1.5})


def test_non_str_key_rejected() -> None:
    with pytest.raises(EngineValidationError):
        to_plain({1: "a"})


def test_unsupported_type_rejected() -> None:
    with pytest.raises(EngineValidationError):
        to_plain({"s": {1, 2}})


def test_bytes_are_utf8_of_json() -> None:
    assert canonical_bytes({"a": 1}) == b'{"a":1}'
