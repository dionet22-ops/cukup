/**
 * Optional Tunda product link (superapp-v1 Requirement 14.2 to 14.4, design "parseProductLink").
 * Pure and offline: the app never fetches the link or its metadata.
 */

export const PRODUCT_LINK_MAX_LENGTH = 2048;

/** Stable error codes: `invalid` = not a usable absolute URL, `scheme` = a URL whose scheme is not http or https. */
export type ProductLinkError = "invalid" | "scheme";

export type ProductLinkResult = { ok: true; url: string | null } | { ok: false; reason: ProductLinkError };

export function parseProductLink(raw: string): ProductLinkResult {
  const text = raw.trim();
  if (text === "") return { ok: true, url: null };
  if (text.length > PRODUCT_LINK_MAX_LENGTH || /\s/.test(text)) return { ok: false, reason: "invalid" };
  let parsed: URL;
  try {
    parsed = new URL(text);
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return { ok: false, reason: "scheme" };
  if (parsed.hostname === "") return { ok: false, reason: "invalid" };
  return { ok: true, url: parsed.href };
}
