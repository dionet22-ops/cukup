/** Display-name fallback (polish-v2 Requirement 7.11). */

import type { Lang } from "./format";

export interface NamedItem {
  id?: string;
  recipe_id?: string | null;
  name_id?: string | null;
  name_en?: string | null;
}

/** A dish-like API object; display names are present only after swaps (money-first R1.3). */
export interface DishNamed extends NamedItem {
  display_name_id?: string | null;
  display_name_en?: string | null;
}

const warned = new Set<string>();

/** "sayur_asam" / "ayam-goreng" -> "Sayur Asam". Pure and deterministic. */
export function humanizeKey(key: string): string {
  return key
    .split(/[\s_-]+/)
    .filter((word) => word.length > 0)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Returns the Display_Name for `lang` unchanged when present. Otherwise returns a readable
 * name built from the item's data key, and logs one dev-only message per item and language.
 */
export function displayNameOrFallback(item: NamedItem, lang: Lang): string {
  const name = lang === "en" ? item.name_en : item.name_id;
  if (name) return name;

  const key = item.id ?? item.recipe_id ?? "";
  if (import.meta.env.DEV) {
    const marker = `${key}|${lang}`;
    if (!warned.has(marker)) {
      warned.add(marker);
      console.warn(`[displayName] missing ${lang} display name for "${key}"; using fallback`);
    }
  }
  return humanizeKey(key);
}

/** Name of a dish for `lang`: the engine's display name when sent, else the original name. */
export function dishName(item: DishNamed, lang: Lang): string {
  const display = lang === "en" ? item.display_name_en : item.display_name_id;
  return display ? display : displayNameOrFallback(item, lang);
}

/** The original (pre-swap) name when the display name differs from it, else null. */
export function originalDishName(item: DishNamed, lang: Lang): string | null {
  const original = lang === "en" ? item.name_en : item.name_id;
  const shown = dishName(item, lang);
  return original && original !== shown ? original : null;
}
