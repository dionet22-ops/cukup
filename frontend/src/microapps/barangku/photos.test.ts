/** superapp-v1 task 7.1 (Requirement 16.3): local photo helper. jsdom has no IndexedDB, so the session fallback runs. */

import { afterEach, describe, expect, it, vi } from "vitest";

import { MAX_PHOTO_BYTES, checkPhoto, deletePhotos, photoUrl, savePhoto } from "./photos";

const image = (size = 10, type = "image/webp") => new File([new Uint8Array(size)], "foto.webp", { type });

const originalCreate = URL.createObjectURL;
const originalRevoke = URL.revokeObjectURL;
afterEach(() => {
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
});

describe("checkPhoto", () => {
  it("accepts an image up to 5 MB and rejects other files and larger images", () => {
    expect(checkPhoto({ type: "image/jpeg", size: MAX_PHOTO_BYTES })).toBeNull();
    expect(checkPhoto({ type: "application/pdf", size: 10 })).toBe("type");
    expect(checkPhoto({ type: "image/webp", size: MAX_PHOTO_BYTES + 1 })).toBe("size");
  });
});

describe("savePhoto without IndexedDB", () => {
  it("keeps the image for this session only and says it is not persisted", async () => {
    expect(globalThis.indexedDB).toBeUndefined();
    const created = vi.fn(() => "blob:test-1");
    const revoked = vi.fn();
    URL.createObjectURL = created;
    URL.revokeObjectURL = revoked;

    const saved = await savePhoto(image());
    if (!saved.ok) throw new Error("expected ok");
    expect(saved.persisted).toBe(false);
    expect(saved.id).toMatch(/^photo-/);

    expect(await photoUrl(saved.id)).toBe("blob:test-1");
    expect(await photoUrl(saved.id)).toBe("blob:test-1");
    expect(created).toHaveBeenCalledTimes(1);

    await deletePhotos([saved.id]);
    expect(revoked).toHaveBeenCalledWith("blob:test-1");
    expect(await photoUrl(saved.id)).toBeNull();
  });

  it("rejects a non-image and an oversized image without storing them", async () => {
    expect(await savePhoto(new File(["x"], "a.txt", { type: "text/plain" }))).toEqual({ ok: false, error: "type" });
    expect(await savePhoto(image(MAX_PHOTO_BYTES + 1))).toEqual({ ok: false, error: "size" });
  });

  it("returns null for an unknown photo id", async () => {
    expect(await photoUrl("photo-unknown")).toBeNull();
  });
});
