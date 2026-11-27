/** Display-name fallback (polish-v2 Requirement 7.11). */

import type { Lang } from "./format";

export interface NamedItem {
  id?: string;
  recipe_id?: string;
  name_id?: string | null;
  name_en?: string | null;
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
