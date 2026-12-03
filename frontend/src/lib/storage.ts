/** Device-only storage (localStorage) with versioned keys and safe parsing. */

export const STORAGE_PREFIX = "cukup.";

export function readJson(key: string): unknown {
  try {
    const text = globalThis.localStorage?.getItem(key);
    return text == null ? null : (JSON.parse(text) as unknown);
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    if (value === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the app keeps working with in-memory state.
  }
}

/** Remove every Cukup key from this device, except keys starting with `keepPrefix` (if given). */
export function clearAll(keepPrefix?: string): void {
  const storage = globalThis.localStorage;
  if (!storage) return;
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key?.startsWith(STORAGE_PREFIX) && !(keepPrefix && key.startsWith(keepPrefix))) keys.push(key);
  }
  keys.forEach((key) => storage.removeItem(key));
}
