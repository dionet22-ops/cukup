/**
 * Response schemas (dapur-app task 11.1). Every money field goes through an opaque transform,
 * so a float, string or missing value fails parsing and is never displayed (Requirement 2.6).
 * Inputs echoed by the API (household, settings) stay plain integers.
 */

import { z } from "zod";

import { bpsFromApi, hoursFromApi, minutesFromApi, rupiahFromApi } from "./money";

const int = z.number().int().refine(Number.isSafeInteger, "not a safe integer");

export const zRupiah = int.transform((n) => rupiahFromApi(n));
export const zBps = int.transform((n) => bpsFromApi(n));
export const zMinutes = int.transform((n) => minutesFromApi(n));
export const zHours = int.transform((n) => hoursFromApi(n));

const meta = {
  currency: z.literal("IDR"),
  province: z.string(),
  period: z.string(),
  price_snapshot_id: z.string(),
};
const metaPrev = { ...meta, period_prev: z.string(), price_snapshot_id_prev: z.string() };

export const badge = z.enum(["official", "reference_estimate", "yours"]);
export type Badge = z.infer<typeof badge>;
const baseUnit = z.enum(["g", "ml", "pcs"]);
export type BaseUnit = z.infer<typeof baseUnit>;

// --------------------------------------------------------------------------- reference data

const recipeStep = z.object({ title: z.string(), text: z.string() });
export type RecipeStep = z.infer<typeof recipeStep>;

export const recipesResponse = z.object({
  recipes: z.array(
    z.object({
      id: z.string(),
      name_id: z.string(),
      name_en: z.string(),
      tags: z.array(z.string()),
      protein_tag: z.enum(["animal", "plant", "none"]),
      commodity_ids: z.array(z.string()),
      /** Recipe line order (buku-resep): first three are the card teaser. */
      ingredient_ids: z.array(z.string()).default([]),
      /** Cooking steps (display text only, never money). */
      steps_id: z.array(recipeStep).default([]),
      steps_en: z.array(recipeStep).default([]),
    }),
  ),
});
export type RecipeInfo = z.infer<typeof recipesResponse>["recipes"][number];

export const commoditiesResponse = z.object({
  commodities: z.array(
    z.object({
      id: z.string(),
      name_id: z.string(),
      name_en: z.string(),
      base_unit: baseUnit,
      /** Catalogue category (superapp-v1 4.1 groups the Needs_List by it). */
      category: z.string().optional(),
    }),
  ),
});
export type CommodityInfo = z.infer<typeof commoditiesResponse>["commodities"][number];

/** Optional dish names after swaps (money-first R1.3). Absent means the original name applies. */
const displayNames = {
  display_name_id: z.string().optional(),
  display_name_en: z.string().optional(),
};

const range = z.object({ low: int, high: int });

export const demoHouseholdResponse = z.object({
  household: z.object({
    id: z.string(),
    name: z.string(),
    province: z.string(),
    adults: int,
    children: int,
    child_factor_permille: int,
    food_budget: int,
    lauk_sayur_envelope: int,
    income: range,
    fixed_installments: range,
    work_hours_per_month: int,
    plan: z.object({
      days: int,
      slots_per_day: int,
      max_per_week: int,
      staples: z.array(z.object({ commodity_id: z.string(), qty_base_per_portion_per_day: int })),
    }),
    favorite_recipe_ids: z.array(z.string()),
    /** Fictional Kitchen_Budget and 7-day Saved_Schedule loaded into the Demo_Slot (superapp-v1 2.9). */
    demo_kitchen_budget: z.object({ period_start: z.string(), amount_rp: int }).optional(),
    demo_schedule: z
      .array(z.object({ date: z.string(), meal: z.enum(["pagi", "siang", "malam"]), recipe_id: z.string(), portions: int }))
      .optional(),
    demo_snapshot_prev: z.string(),
    demo_snapshot_now: z.string(),
  }),
});
export type DemoHousehold = z.infer<typeof demoHouseholdResponse>["household"];

// --------------------------------------------------------------------------- prices and dishes

export const pricesResponse = z.object({
  ...meta,
  prices: z.array(
    z.object({
      commodity_id: z.string(),
      price_per_ref_unit: zRupiah,
      source_tag: z.string(),
      is_stale: z.boolean(),
      badge,
      name_id: z.string(),
      name_en: z.string(),
      base_unit: baseUnit,
    }),
  ),
  missing: z.array(z.string()),
});

export const rankingResponse = z.object({
  ...metaPrev,
  ranked: z.array(
    z.object({
      recipe_id: z.string(),
      name_id: z.string(),
      name_en: z.string(),
      cost_prev: zRupiah,
      ...displayNames,
      cost_now: zRupiah,
      delta_rupiah: zRupiah,
      delta_bps: zBps.nullable(),
      top_driver_commodity_id: z.string().nullable(),
    }),
  ),
  unpriced: z.array(
    z.object({
      recipe_id: z.string(),
      name_id: z.string(),
      name_en: z.string(),
      commodity_ids: z.array(z.string()),
    }),
  ),
});
export type Ranking = z.infer<typeof rankingResponse>;

export const deltaResponse = z.object({
  ...metaPrev,
  recipe_name_id: z.string(),
  recipe_name_en: z.string(),
  ...displayNames,
  delta: z.object({
    recipe_id: z.string(),
    cost_prev: zRupiah,
    cost_now: zRupiah,
    delta_rupiah: zRupiah,
    delta_bps: zBps.nullable(),
    drivers: z.array(
      z.object({
        commodity_id: z.string(),
        cost_prev: zRupiah,
        cost_now: zRupiah,
        contribution: zRupiah,
      }),
    ),
  }),
});

export const swapsResponse = z.object({
  ...meta,
  recipe_id: z.string(),
  swaps: z.array(
    z.object({
      rule_id: z.string(),
      recipe_id: z.string(),
      ...displayNames,
      from_commodity: z.string(),
      to_commodity: z.string(),
      cost_before: zRupiah,
      cost_after: zRupiah,
      savings: zRupiah,
      flavor_note_id: z.string(),
      flavor_note_en: z.string(),
    }),
  ),
});

export const monthlyImpactResponse = z.object({
  ...meta,
  recipe_id: z.string(),
  rule_id: z.string(),
  cost_before: zRupiah,
  cost_after: zRupiah,
  savings_per_meal: zRupiah,
  occurrences: int,
  monthly_savings: zRupiah,
});

// --------------------------------------------------------------------------- plan

export const planResponse = z.object({
  ...meta,
  plan: z.object({
    slots: z.array(
      z.object({ slot_index: int, day: int, recipe_id: z.string(), cost: zRupiah, ...displayNames }),
    ),
    changes: z.array(
      z.object({
        action_id: z.string(),
        kind: z.enum(["swap", "replace"]),
        savings: zRupiah,
        disruption: int,
        description_id: z.string(),
        description_en: z.string(),
        recipe_id: z.string().nullable(),
        ...displayNames,
        from_commodity: z.string().nullable(),
        to_commodity: z.string().nullable(),
        rule_id: z.string().nullable(),
        slot_index: int.nullable(),
        replacement_recipe_id: z.string().nullable(),
        /** polish-v2 6.4: meal slots the change touches and their 0-based plan-day range (engine). */
        affected_meals: int.optional(),
        first_day: int.nullable().optional(),
        last_day: int.nullable().optional(),
      }),
    ),
    total: zRupiah,
    feasible: z.boolean(),
    shortfall: zRupiah,
    budget: zRupiah,
    baseline_total: zRupiah,
    total_savings: zRupiah,
  }),
});

export const shoppingResponse = z.object({
  ...meta,
  week_index: int,
  days_in_week: int,
  shopping_list: z.object({
    lines: z.array(
      z.object({
        commodity_id: z.string(),
        /** One-adult-portion quantity (unchanged by the portion factor). */
        total_qty_base: int,
        /** Household-scaled quantity, same basis as `cost`. */
        qty_family_base: int,
        price_per_ref_unit: zRupiah,
        cost: zRupiah,
        source_tag: z.string(),
        is_stale: z.boolean(),
        badge,
      }),
    ),
    total: zRupiah,
  }),
});

// --------------------------------------------------------------------------- schedule and budget

const meal = z.enum(["pagi", "siang", "malam"]);

/** POST /schedule/cost. `delta` (signed, Engine) is present only when `compare_to` was sent. */
export const scheduleCostResponse = z.object({
  ...meta,
  slots: z.array(
    z.object({
      date: z.string(),
      meal,
      recipe_id: z.string(),
      portions: int,
      ...displayNames,
      cost: zRupiah,
      complete: z.boolean(),
      missing_commodity_ids: z.array(z.string()),
      /** Per-ingredient lines (task 3.1). `cost`/`price_per_ref_unit` are null when unpriced. */
      lines: z
        .array(
          z.object({
            commodity_id: z.string(),
            unit: z.string(),
            qty_family_base: int,
            price_per_ref_unit: zRupiah.nullable(),
            cost: zRupiah.nullable(),
            source_tag: z.string().nullable(),
            is_stale: z.boolean(),
            badge: badge.optional(),
          }),
        )
        .default([]),
    }),
  ),
  total: zRupiah,
  complete: z.boolean(),
  missing_commodity_ids: z.array(z.string()),
  compare_to_total: zRupiah.optional(),
  compare_to_complete: z.boolean().optional(),
  delta: zRupiah.optional(),
});
export type ScheduleCostResult = z.infer<typeof scheduleCostResponse>;

const needsLine = z.object({
  commodity_id: z.string(),
  unit: z.string(),
  total_qty_base: int,
  qty_family_base: int,
  /** Null (with `cost` null) when the commodity has no price: never shown as zero. */
  price_per_ref_unit: zRupiah.nullable(),
  cost: zRupiah.nullable(),
  source_tag: z.string().nullable(),
  is_stale: z.boolean(),
  badge,
});

const needsList = z.object({
  lines: z.array(needsLine),
  total: zRupiah,
  complete: z.boolean(),
  missing_commodity_ids: z.array(z.string()),
});

/** POST /schedule/needs. `shopping_list` is the list merged across weeks. */
export const scheduleNeedsResponse = z.object({
  ...meta,
  weeks: z.array(needsList.extend({ week_start: z.string() })),
  shopping_list: needsList,
  total: zRupiah,
  complete: z.boolean(),
  missing_commodity_ids: z.array(z.string()),
  subtracted: z.array(needsLine),
});
export type ScheduleNeedsResult = z.infer<typeof scheduleNeedsResponse>;
export type NeedsLine = z.infer<typeof needsLine>;

/** POST /budget/remaining: budget minus actual spend only. `remaining` may be negative. */
export const budgetRemainingResponse = z.object({
  currency: z.literal("IDR"),
  price_snapshot_id: z.string().nullable(),
  budget: zRupiah,
  actual_spend: zRupiah,
  remaining: zRupiah,
});
export type BudgetRemainingResult = z.infer<typeof budgetRemainingResponse>;

export const moversResponse = z.object({
  ...metaPrev,
  market: z.object({
    snapshot_prev_id: z.string(),
    snapshot_now_id: z.string(),
    movers: z.array(
      z.object({
        commodity_id: z.string(),
        price_prev: zRupiah,
        price_now: zRupiah,
        delta_rupiah: zRupiah,
        delta_bps: zBps.nullable(),
        plan_qty_base: int,
        cost_prev: zRupiah,
        cost_now: zRupiah,
        impact: zRupiah,
        source_tag_now: z.string(),
        is_stale_now: z.boolean(),
        badge_now: badge,
      }),
    ),
    missing: z.array(z.object({ commodity_id: z.string(), missing_in: z.array(z.string()) })),
    total_impact: zRupiah,
  }),
});

// --------------------------------------------------------------------------- dompet, tunda, explain

/** Cooking_Budget_Balance (POST /budget/impact). */
export const budgetImpactResponse = z.object({
  currency: z.literal("IDR"),
  metric: z.literal("cooking_budget_balance"),
  impact: z.object({
    plan_total: zRupiah,
    food_envelope: zRupiah,
    remaining: zRupiah,
    over_by: zRupiah,
  }),
});

/** Household_Balance (POST /dompet/breathing-room). */
export const breathingRoomResponse = z.object({
  currency: z.literal("IDR"),
  metric: z.literal("household_balance"),
  breathing_room: z.object({
    income: zRupiah,
    fixed_installments: zRupiah,
    envelopes: z.array(z.object({ id: z.string(), amount: zRupiah })),
    envelopes_total: zRupiah,
    remaining: zRupiah,
    over_by: zRupiah,
    basis: z.enum(["exact", "conservative"]),
  }),
});

export const hoursResponse = z.object({
  currency: z.literal("IDR"),
  results: z.array(
    z.object({
      id: z.string(),
      hours: z.object({
        price: zRupiah,
        monthly_income: zRupiah,
        work_hours_per_month: int,
        minutes: zMinutes,
        hours_rounded: zHours,
      }),
    }),
  ),
});

export const explainResponse = z.object({
  text: z.string(),
  provider: z.enum(["template", "llm"]),
});

// --------------------------------------------------------------------------- errors

export const missingPriceBody = z.object({
  detail: z.object({
    code: z.literal("missing_price"),
    commodity_ids: z.array(z.string()),
    message: z.string(),
  }),
});

export const validationBody = z.object({
  detail: z.array(
    z.object({ loc: z.array(z.union([z.string(), z.number()])), msg: z.string() }).passthrough(),
  ),
});
