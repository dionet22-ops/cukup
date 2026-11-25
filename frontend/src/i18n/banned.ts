/** Words never used in UI copy (product principle 2, dapur-app Requirement 11.2). */
export const BANNED_WORDS = ["boros", "irit", "hemat", "wasteful", "frugal", "cheapskate"] as const;

const pattern = new RegExp(`\\b(${BANNED_WORDS.join("|")})\\b`, "gi");

/** Banned words found in `text` (lower case, in order of appearance). */
export function findBannedWords(text: string): string[] {
  return [...text.matchAll(pattern)].map((m) => (m[1] ?? "").toLowerCase());
}
