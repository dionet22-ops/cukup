/**
 * Today's meals for Beranda (superapp-v1 Requirements 3.1-3.5, buku-resep batch B).
 *
 * One hook feeds both the hero card (first meal) and the "Menu hari ini" list, so the two always
 * show the same dish and the same Engine cost. Meals come from the Saved_Schedule when one exists,
 * else from the active plan. A meal without a complete price has `cost: null` and is shown as
 * "Estimasi belum lengkap", never as zero. The hook formats nothing and computes no money.
 */

import { useQuery } from "@tanstack/react-query";

import { nameOf } from "../i18n";
import { getRecipes, postPlan, postScheduleCost } from "../lib/api";
import { type DishNamed, dishName } from "../lib/displayName";
import { direction, type Rupiah } from "../lib/money";
import { useDishRanking } from "../microapps/dapur/BulanIni";
import { useActiveSchedule } from "../state/activeSlot";
import { useLanguage } from "../state/language";
import type { Profile } from "../state/profile";
import { useClock } from "./clock";
import { useToday } from "./today";

export interface TodayMeal {
  key: string;
  recipeId: string;
  /** Display name of the dish, the recipe id while recipes load. */
  name: string;
  /** Meal id (`pagi`, `siang`, `malam`) for a scheduled meal, or the 1-based plan slot number. */
  meal: { kind: "meal"; id: "pagi" | "siang" | "malam" } | { kind: "slot"; n: number };
  portions: number;
  /** Engine cost per cook, or null when the estimate is incomplete. */
  cost: Rupiah | null;
  /** Link to the dish detail. */
  to: string;
}

export type TodayMealsState =
  | { status: "loading" }
  | { status: "error"; error: unknown }
  | { status: "empty" }
  | { status: "ready"; meals: TodayMeal[]; demo: boolean; iso: string };

export function useTodayMeals(profile: Profile): TodayMealsState {
  const lang = useLanguage();
  const clock = useClock();
  const { iso, demo } = useToday();
  const { saved } = useActiveSchedule();
  const hasSaved = saved.length > 0;

  const cost = useQuery({
    queryKey: ["scheduleCost", profile.province, profile.periodNow, profile.adults, profile.children, profile.childFactorPermille, profile.overrides, saved],
    queryFn: () => postScheduleCost(profile, saved),
    enabled: hasSaved,
  });
  const plan = useQuery({
    queryKey: ["plan", profile.province, profile.periodNow, profile.favoriteRecipeIds, profile.overrides, profile.adults, profile.children, profile.childFactorPermille],
    queryFn: () => postPlan(profile),
    enabled: !hasSaved,
  });
  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  const ranking = useDishRanking(profile, !hasSaved);

  const nameFor = (id: string, names?: DishNamed) => {
    const info = recipes.data?.data.recipes.find((r) => r.id === id);
    // money-first R1.6: the Engine display name (after a swap) wins over the recipe's original name.
    if (names && (lang === "en" ? names.display_name_en : names.display_name_id)) {
      return dishName({ ...names, id, name_id: info?.name_id, name_en: info?.name_en }, lang);
    }
    return info ? nameOf(lang, info) : id;
  };

  if (hasSaved) {
    if (cost.isError) return { status: "error", error: cost.error };
    if (!cost.data) return { status: "loading" };
    // Demo_Slot: the fixed demo day, whatever the system date is. Personal: the real clock.
    const meals = cost.data.data.slots
      .filter((s) => s.date === iso)
      .map<TodayMeal>((m) => ({
        key: `${m.date}-${m.meal}`,
        recipeId: m.recipe_id,
        name: nameFor(m.recipe_id, m),
        meal: { kind: "meal", id: m.meal },
        portions: m.portions,
        cost: m.complete ? m.cost : null,
        to: `/app/hidangan/${encodeURIComponent(m.recipe_id)}?portions=${m.portions}&slot=${m.date}:${m.meal}`,
      }));
    return meals.length === 0 ? { status: "empty" } : { status: "ready", meals, demo, iso };
  }

  if (plan.isError) return { status: "error", error: plan.error };
  if (!plan.data) return { status: "loading" };
  const slots = plan.data.data.plan.slots;
  if (slots.length === 0) return { status: "empty" };

  // Assumption: the plan repeats every `days` days; today maps to the (date - 1) mod days plan day.
  const days = slots.reduce((max, s) => (s.day > max ? s.day : max), 0) + 1;
  const today = (clock().getDate() - 1) % days;
  const planMeals = slots.filter((s) => s.day === today).sort((a, b) => a.slot_index - b.slot_index);
  if (planMeals.length === 0) return { status: "empty" };

  const unpriced = new Set(ranking.data?.data.unpriced.map((u) => u.recipe_id) ?? []);
  const meals = planMeals.map<TodayMeal>((m, i) => ({
    key: String(m.slot_index),
    recipeId: m.recipe_id,
    name: nameFor(m.recipe_id),
    meal: { kind: "slot", n: i + 1 },
    portions: 1,
    cost: unpriced.has(m.recipe_id) || direction(m.cost) !== "up" ? null : m.cost,
    to: `/app/hidangan/${encodeURIComponent(m.recipe_id)}`,
  }));
  return { status: "ready", meals, demo, iso };
}
