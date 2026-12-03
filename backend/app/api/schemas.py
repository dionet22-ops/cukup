"""schemas.py — Request models (validation only, no money math)."""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

Money = Annotated[int, Field(strict=True, ge=0)]
Count = Annotated[int, Field(strict=True, ge=0, le=20)]
Slug = Annotated[str, Field(pattern=r"^[a-z0-9_-]{1,40}$")]
Period = Annotated[str, Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")]
CommodityId = Annotated[str, Field(pattern=r"^[a-z0-9_]{1,60}$")]
SwapActionId = Annotated[str, Field(pattern=r"^swap:[a-z0-9_-]{1,60}:[a-z0-9_-]{1,60}$")]
Overrides = dict[CommodityId, Annotated[int, Field(strict=True, gt=0)]]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class HouseholdIn(_Strict):
    """Household composition. Portion factors are computed by the engine."""

    id: str = Field(default="household", max_length=60)
    adults: Count
    children: Count
    child_factor_permille: Annotated[int, Field(strict=True, ge=0, le=1000)] = 500

    @model_validator(mode="after")
    def _non_empty(self) -> HouseholdIn:
        if self.adults + self.children == 0:
            raise ValueError("household needs at least one adult or child")
        return self


class DishCostRequest(_Strict):
    household: HouseholdIn
    recipe_ids: list[str] = Field(min_length=1, max_length=50)
    province: Slug
    period: Period
    user_overrides: Overrides = Field(default_factory=dict)


class DeltaRequest(_Strict):
    household: HouseholdIn
    province: Slug
    period_prev: Period
    period_now: Period
    user_overrides: Overrides = Field(default_factory=dict)


class SwapRequest(_Strict):
    household: HouseholdIn
    recipe_id: str
    province: Slug
    period: Period
    user_overrides: Overrides = Field(default_factory=dict)


class StapleIn(_Strict):
    commodity_id: CommodityId
    qty_base_per_portion_per_day: Annotated[int, Field(strict=True, ge=0, le=100_000)]


class PlanIn(_Strict):
    household: HouseholdIn
    province: Slug
    period: Period
    favorite_recipe_ids: list[str] = Field(min_length=1, max_length=50)
    days: Annotated[int, Field(strict=True, ge=1, le=62)]
    slots_per_day: Annotated[int, Field(strict=True, ge=1, le=6)]
    max_per_week: Annotated[int, Field(strict=True, ge=1, le=42)]
    budget: Money  # the "lauk & sayur" envelope (dishes and staples), not the total food budget
    staples: list[StapleIn] = Field(default_factory=list, max_length=10)
    user_overrides: Overrides = Field(default_factory=dict)


class ShoppingRequest(_Strict):
    plan: PlanIn
    week_index: Annotated[int, Field(strict=True, ge=0, le=8)]
    # None (omitted) = every swap the planner made; [] = none; a list = only those.
    accepted_swaps: list[SwapActionId] | None = Field(default=None, max_length=50)


class MoversRequest(_Strict):
    plan: PlanIn
    period_prev: Period


class BudgetRequest(_Strict):
    plan_total: Money
    food_envelope: Money


class RankingRequest(_Strict):
    household: HouseholdIn
    recipe_ids: list[str] = Field(min_length=1, max_length=50)
    province: Slug
    period_prev: Period
    period_now: Period
    user_overrides: Overrides = Field(default_factory=dict)


class MonthlyImpactRequest(_Strict):
    plan: PlanIn
    recipe_id: str
    rule_id: str


class BreathingRoomRequest(_Strict):
    """Income and installments as ranges (low == high for an exact amount)."""

    income_low: Money
    income_high: Money
    installments_low: Money
    installments_high: Money
    food_budget: Money
    lauk_sayur_envelope: Money
    lauk_sayur_spend: Money


class WishItem(_Strict):
    id: str = Field(min_length=1, max_length=60)
    price: Money


class HoursRequest(_Strict):
    monthly_income: Annotated[int, Field(strict=True, gt=0)]
    work_hours_per_month: Annotated[int, Field(strict=True, ge=1, le=744)]
    items: list[WishItem] = Field(min_length=1, max_length=50)


IsoDate = Annotated[str, Field(pattern=r"^\d{4}-\d{2}-\d{2}$")]
RecipeId = Annotated[str, Field(min_length=1, max_length=80)]


class ScheduleSlotRequest(_Strict):
    date: IsoDate
    meal: Literal["pagi", "siang", "malam"]
    recipe_id: RecipeId
    portions: Annotated[int, Field(strict=True, ge=1, le=20)]


Slots = Annotated[list[ScheduleSlotRequest], Field(max_length=100)]


class ScheduleCostRequest(_Strict):
    household: HouseholdIn
    province: Slug
    period: Period
    slots: Slots
    compare_to: Slots | None = None
    user_overrides: Overrides = Field(default_factory=dict)


class ScheduleNeedsRequest(_Strict):
    household: HouseholdIn
    province: Slug
    period: Period
    slots: Slots
    owned: list[CommodityId] | None = Field(default=None, max_length=200)
    user_overrides: Overrides = Field(default_factory=dict)


class BudgetRemainingRequest(_Strict):
    """Give ``actual_spend`` or ``purchases`` (not both); neither means no spend (0)."""

    budget: Money
    actual_spend: Money | None = None
    purchases: list[Money] | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def _one_spend_source(self) -> BudgetRemainingRequest:
        if self.actual_spend is not None and self.purchases is not None:
            raise ValueError("give either actual_spend or purchases, not both")
        return self


class ExplainRequest(_Strict):
    kind: Literal["dish_delta", "plan", "market_movers", "budget_impact"]
    facts: dict
    lang: Literal["id", "en"] = "id"
