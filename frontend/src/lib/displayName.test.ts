import { describe, expect, it, vi } from "vitest";

import { displayNameOrFallback } from "./displayName";

describe("displayNameOrFallback", () => {
  it("returns the existing Display_Name unchanged", () => {
    expect(displayNameOrFallback({ id: "sayur_asam", name_id: "Sayur asam", name_en: "Sour veg soup" }, "id")).toBe(
      "Sayur asam",
    );
    expect(displayNameOrFallback({ id: "sayur_asam", name_id: "Sayur asam", name_en: "Sour veg soup" }, "en")).toBe(
      "Sour veg soup",
    );
  });

  it("humanizes separators and capitalizes words when the name is missing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(displayNameOrFallback({ id: "ayam_goreng-kremes" }, "id")).toBe("Ayam Goreng Kremes");
    warn.mockRestore();
  });

  it("logs one dev message per item and language", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    displayNameOrFallback({ id: "tempe_x1" }, "en");
    displayNameOrFallback({ id: "tempe_x1" }, "en");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain("tempe_x1");
    expect(warn.mock.calls[0]?.[0]).toContain("en");
    warn.mockRestore();
  });
});
