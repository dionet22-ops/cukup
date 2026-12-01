/**
 * superapp-v1 task 6.2.
 * Feature: superapp-v1, Property 15: Closed Belanja
 * Validates: Requirement 15.4
 *
 * Runs: 40 instead of the default 100, because each run renders the whole app
 * through the real routes and awaits the lazy page.
 */

import { cleanup, screen, within } from "@testing-library/react";
import fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { configureApi } from "../lib/api";
import { profileStore } from "../state/profile";
import { demoProfile, liveFetch } from "../test/bundle";
import { renderApp } from "../test/render";

const CLOSED = ["belanja", "keranjang", "cart", "checkout", "bayar"] as const;
const segment = fc.stringMatching(/^[A-Za-z0-9_-]{1,12}$/);

describe("Feature: superapp-v1, Property 15: Closed Belanja", () => {
  beforeEach(() => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    profileStore.set(demoProfile());
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders only the closed Belanja page for closed first segments", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...CLOSED),
        fc.array(segment, { minLength: 0, maxLength: 4 }),
        async (first, rest) => {
          const path = ["/app", first, ...rest].join("/");
          const { unmount } = renderApp(path);
          try {
            const page = await screen.findByTestId("belanja-page");
            const link = within(page).getByRole("link", { name: "Buka daftar kebutuhan" });
            expect(link).toHaveAttribute("href", "/app/daftar");
            expect(within(page).getAllByRole("link")).toHaveLength(1);
            expect(within(page).queryAllByRole("button")).toHaveLength(0);
            expect(page.querySelector("img, form, input, button, select, textarea")).toBeNull();
            const text = page.textContent ?? "";
            expect(text).not.toMatch(/Rp/);
            expect(text).not.toMatch(/keranjang|checkout|bayar|\bbeli\b/i);
          } finally {
            unmount();
            cleanup();
          }
        },
      ),
      { numRuns: 40 },
    );
  }, 60_000);

  it("does not render Belanja for other first segments", async () => {
    for (const path of ["/app/dapur", "/app/daftar", "/app/dapur/belanja"]) {
      const { unmount } = renderApp(path);
      await screen.findAllByRole("heading", { level: 1 });
      expect(screen.queryByTestId("belanja-page")).toBeNull();
      unmount();
      cleanup();
    }
  }, 30_000);
});
