/**
 * Canonical JSON and demo-bundle keys (dapur-app task 11.4).
 *
 * Same rules as the backend (`app/engine/serialize.py`, Python `json.dumps(sort_keys=True,
 * separators=(",", ":"), ensure_ascii=True)`): sorted object keys, no whitespace, non-ASCII
 * escaped as \uXXXX, integers only.
 */

function escapeNonAscii(json: string): string {
  return json.replace(/[\u0080-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
}

export function canonical(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw new Error(`canonical: non-integer number ${value}`);
    return String(value);
  }
  if (typeof value === "string") return escapeNonAscii(JSON.stringify(value));
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${escapeNonAscii(JSON.stringify(k))}:${canonical(v)}`).join(",")}}`;
  }
  throw new Error(`canonical: unsupported value of type ${typeof value}`);
}

/** Path with a query string sorted by key (matches Python `urlencode(sorted(...))`). */
export function withQuery(path: string, params: Record<string, string>): string {
  const sorted = Object.keys(params)
    .sort()
    .map((k) => [k, params[k] as string]);
  return `${path}?${new URLSearchParams(sorted).toString()}`;
}

/** Demo-bundle lookup key: "<METHOD> <path>" or "<METHOD> <path> <canonical body>". */
export function keyFor(method: string, path: string, body?: unknown): string {
  return body === undefined ? `${method} ${path}` : `${method} ${path} ${canonical(body)}`;
}
