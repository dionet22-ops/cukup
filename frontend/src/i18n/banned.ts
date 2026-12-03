/** Words never used in UI copy (product principle 2, dapur-app Requirement 11.2). */
export const BANNED_WORDS = ["boros", "irit", "hemat", "wasteful", "frugal", "cheapskate"] as const;

// Inflected forms too: berhemat, menghemat, penghematan, pengiritan, memboroskan, keborosan.
const pattern = new RegExp(
  `\\b((?:ber|meng|peng|mem|pem|ke|di|se)?(?:boros|irit|hemat)\\w*|wasteful|frugal|cheapskate)\\b`,
  "gi",
);

/** Banned words found in `text` (lower case, in order of appearance). */
export function findBannedWords(text: string): string[] {
  return [...text.matchAll(pattern)].map((m) => (m[1] ?? "").toLowerCase());
}

/** polish-v2 Requirement 7.2: Indonesian copy addresses the reader as "kamu", never these. */
const formalPattern = /\b(anda|bapak\/ibu|bapak|ibu)\b/gi;

/** Formal address words found in Indonesian `text`. */
export function findFormalAddress(text: string): string[] {
  return [...text.matchAll(formalPattern)].map((m) => (m[1] ?? "").toLowerCase());
}

/** polish-v2 Requirement 7.9: the child-portion label is a cost assumption, not a nutrition claim. */
const healthPattern = /\b(nutrition|nutritional|gizi|healthy|health|sehat|kesehatan)\b/gi;

/** Nutrition or health words found in `text`. */
export function findHealthClaims(text: string): string[] {
  return [...text.matchAll(healthPattern)].map((m) => (m[1] ?? "").toLowerCase());
}

/**
 * polish-v2 Requirement 7.6: the one approved exception. Only these i18n keys may contain only this
 * exact phrase ("Potensi hemat", Potential_Savings copy); it is not a blanket unban of "hemat".
 */
export const APPROVED_PHRASES: Readonly<Record<string, string>> = {
  "rencana.potentialSavings": "Potensi hemat",
  "bulanini.potential": "Potensi hemat",
  // money-first R2.1: the mandated Beranda section title.
  "beranda.kitchen.title": "Hemat dari dapur",
};

/** Banned words in an i18n entry, after removing the approved phrase scoped to that key. */
export function findBannedInEntry(key: string, text: string): string[] {
  const phrase = APPROVED_PHRASES[key];
  return findBannedWords(phrase ? text.split(phrase).join("") : text);
}
