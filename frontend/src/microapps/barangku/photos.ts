/**
 * Local photo helper (superapp-v1 task 7.1, Requirement 16.3).
 *
 * Photos live in the IndexedDB database `cukup-photos` on this device. Nothing is uploaded. When
 * IndexedDB is not available or fails, the image is kept in memory for this session only and the
 * caller is told it is not persisted, so the screen can say so and continue.
 */

const DB_NAME = "cukup-photos";
const STORE = "photos";
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export type PhotoError = "type" | "size";
export type SavePhotoResult =
  | { ok: true; id: string; persisted: boolean }
  | { ok: false; error: PhotoError };

/** Session-only fallback when IndexedDB fails. Cleared when the page is closed. */
const memory = new Map<string, Blob>();
const urls = new Map<string, string>();

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const idb = globalThis.indexedDB;
    if (!idb) {
      reject(new Error("indexedDB unavailable"));
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = idb.open(DB_NAME, 1);
    } catch (e) {
      reject(e instanceof Error ? e : new Error("indexedDB open failed"));
      return;
    }
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("indexedDB open failed"));
    request.onblocked = () => reject(new Error("indexedDB blocked"));
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("indexedDB request failed"));
      tx.onabort = () => reject(tx.error ?? new Error("indexedDB aborted"));
    });
  } finally {
    db.close();
  }
}

const newId = (): string => `photo-${crypto.randomUUID()}`;

/** Check a chosen file before it is stored: an image of at most 5 MB. */
export function checkPhoto(file: Pick<Blob, "type" | "size">): PhotoError | null {
  if (!file.type.startsWith("image/")) return "type";
  if (file.size > MAX_PHOTO_BYTES) return "size";
  return null;
}

/** Store a chosen image on this device. Never throws; reports `persisted: false` for the session fallback. */
export async function savePhoto(file: Blob): Promise<SavePhotoResult> {
  const problem = checkPhoto(file);
  if (problem) return { ok: false, error: problem };
  const id = newId();
  try {
    await withStore("readwrite", (store) => store.put(file, id));
    return { ok: true, id, persisted: true };
  } catch {
    memory.set(id, file);
    return { ok: true, id, persisted: false };
  }
}

/** Object URL for a stored photo, or null when it is gone or cannot be read. Cached per id. */
export async function photoUrl(id: string): Promise<string | null> {
  const cached = urls.get(id);
  if (cached) return cached;
  let blob: Blob | undefined = memory.get(id);
  if (!blob) {
    try {
      blob = (await withStore("readonly", (store) => store.get(id))) as Blob | undefined;
    } catch {
      return null;
    }
  }
  if (!blob || typeof URL.createObjectURL !== "function") return null;
  const url = URL.createObjectURL(blob);
  urls.set(id, url);
  return url;
}

/** Remove photos from this device. Best effort: a failure leaves the photo in place and is ignored. */
export async function deletePhotos(ids: readonly string[]): Promise<void> {
  for (const id of ids) {
    memory.delete(id);
    const url = urls.get(id);
    if (url && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(url);
    urls.delete(id);
    try {
      await withStore("readwrite", (store) => store.delete(id));
    } catch {
      // Nothing more can be done here.
    }
  }
}
