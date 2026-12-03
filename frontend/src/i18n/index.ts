/** Two-language copy (dapur-app Requirement 11). Bahasa Indonesia is the default. */

import { useCallback } from "react";

import { displayNameOrFallback, type NamedItem } from "../lib/displayName";
import type { Lang } from "../lib/format";
import { useLanguage } from "../state/language";
import en from "./en.json";
import id from "./id.json";

export type MessageKey = keyof typeof id;
export const dictionaries: Record<Lang, Record<string, string>> = { id, en };

/** Interpolate `{name}` placeholders. Params are already formatted strings. */
export function translate(lang: Lang, key: MessageKey, params?: Record<string, string>): string {
  const template = dictionaries[lang][key] ?? dictionaries.id[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => params[name] ?? match);
}

export type Translate = (key: MessageKey, params?: Record<string, string>) => string;

export function useT(): Translate {
  const lang = useLanguage();
  return useCallback((key, params) => translate(lang, key, params), [lang]);
}

/** "2026-11" -> "November 2026". */
export function periodLabel(lang: Lang, period: string): string {
  const [year = "", month = ""] = period.split("-");
  const monthKey = `month.${month}` as MessageKey;
  return translate(lang, "period.month", { month: translate(lang, monthKey), year });
}

/** Display name for an API object with name_id / name_en. */
export function nameOf(lang: Lang, item: NamedItem): string {
  return displayNameOrFallback(item, lang);
}
