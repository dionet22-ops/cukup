// Feature: superapp-v1, Property 13: Greeting bands
// Validates: Requirements 1.5

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { Beranda } from "./Beranda";
import { ClockContext } from "./clock";
import { type GreetingBand, greeting } from "./greeting";

/** Independent oracle: the Requirement 1.5 table. */
function expectedBand(hour: number): GreetingBand {
  if (hour >= 4 && hour <= 10) return "pagi";
  if (hour >= 11 && hour <= 14) return "siang";
  if (hour >= 15 && hour <= 17) return "sore";
  return "malam"; // 18..23 and 0..3
}

const BANDS: GreetingBand[] = ["pagi", "siang", "sore", "malam"];

describe("Feature: superapp-v1, Property 13: Greeting bands", () => {
  it("returns exactly one band per hour 0..23 and it matches the table", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 23 }), (hour) => {
        const band = greeting(hour);
        expect(BANDS.filter((b) => b === band)).toHaveLength(1);
        expect(band).toBe(expectedBand(hour));
      }),
      { numRuns: 100 },
    );
  });

  it("covers all 24 hours with the table sizes 7/4/3/10", () => {
    const counts = { pagi: 0, siang: 0, sore: 0, malam: 0 };
    for (let h = 0; h < 24; h++) counts[greeting(h)]++;
    expect(counts).toEqual({ pagi: 7, siang: 4, sore: 3, malam: 10 });
  });

  it("Beranda renders the band greeting for the injected Clock hour", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 23 }), (hour) => {
        const { unmount } = render(
          createElement(
            ClockContext.Provider,
            { value: () => new Date(2026, 10, 27, hour, 30, 0) },
            createElement(
              QueryClientProvider,
              { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
              createElement(MemoryRouter, null, createElement(Beranda)),
            ),
          ),
        );
        const heading = screen.getByRole("heading", { level: 1 });
        expect(heading.textContent ?? "").toMatch(new RegExp(`Selamat ${expectedBand(hour)}`));
        unmount();
      }),
      { numRuns: 24 },
    );
  });
});
