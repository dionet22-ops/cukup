/**
 * Buku Resep card models (spec buku-resep R3). Joins `GET /recipes` with the Engine ranking answer
 * of all recipes. Lookup only: every rupiah value is passed through from the Engine unchanged.
 */

import type { Rupiah } from "../../lib/money";
import type { Ranking, RecipeInfo, RecipeStep } from "../../lib/schemas";

/** Steps of a recipe in the active language (Indonesian when the English list is empty). */
export function stepsFor(lang: "id" | "en", recipe: RecipeInfo | undefined): RecipeStep[] {
  if (!recipe) return [];
  return lang === "en" && recipe.steps_en.length > 0 ? recipe.steps_en : recipe.steps_id;
}

export type CardCost =
  | { kind: "cost"; costNow: Rupiah; delta: Rupiah }
  | { kind: "missing"; commodityIds: string[] }
  | { kind: "pending" };

export interface RecipeCardModel {
  recipe: RecipeInfo;
  /** First three ingredient ids in recipe line order. */
  teaserIds: string[];
  cost: CardCost;
}

/** Ingredient ids in line order; falls back to the sorted `commodity_ids` for older responses. */
export function teaserIds(recipe: RecipeInfo, count = 3): string[] {
  const ordered = recipe.ingredient_ids.length > 0 ? recipe.ingredient_ids : recipe.commodity_ids;
  return ordered.slice(0, count);
}

export function cardModels(recipes: readonly RecipeInfo[], ranking: Ranking | undefined): RecipeCardModel[] {
  return recipes.map((recipe) => {
    const ranked = ranking?.ranked.find((r) => r.recipe_id === recipe.id);
    const unpriced = ranking?.unpriced.find((u) => u.recipe_id === recipe.id);
    const cost: CardCost = ranked
      ? { kind: "cost", costNow: ranked.cost_now, delta: ranked.delta_rupiah }
      : unpriced
        ? { kind: "missing", commodityIds: unpriced.commodity_ids }
        : { kind: "pending" };
    return { recipe, teaserIds: teaserIds(recipe), cost };
  });
}

/** Sorted unique commodity ids that block at least one card, with the number of blocked recipes. */
export function missingSummary(cards: readonly RecipeCardModel[]): { commodityIds: string[]; recipeCount: number } {
  const ids = new Set<string>();
  let recipeCount = 0;
  for (const card of cards) {
    if (card.cost.kind !== "missing") continue;
    recipeCount += 1;
    for (const id of card.cost.commodityIds) ids.add(id);
  }
  return { commodityIds: [...ids].sort(), recipeCount };
}
