/**
 * Landing responsive layout (polish-v2 task 8.5, Requirements 10.7, 10.8, 5.10).
 * Class-based assertions only. Real viewport overflow checks run in task 9.3 (Playwright).
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { configureApi } from "../lib/api";
import { liveFetch } from "../test/bundle";
import { renderApp } from "../test/render";

describe("landing responsive layout", () => {
  it("puts hero and cards in two columns from 1024px and stacks below", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    renderApp("/");
    await screen.findByRole("heading", { level: 1 });

    const top = screen.getByTestId("landing-top");
    expect(top).toHaveClass("grid-cols-1", "min-[1024px]:grid-cols-2");
    // Hero first (left), cards second (right), in DOM order.
    expect(top.children[0]).toBe(screen.getByTestId("hero"));
    expect(top.children[1]).toBe(screen.getByTestId("bento-cards"));
    expect(top.className).not.toMatch(/(^|\s)(sm|md):grid-cols-2/);
  });

  it("lets grid children shrink so nothing forces horizontal scroll", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    renderApp("/");
    await screen.findByRole("heading", { level: 1 });

    expect(screen.getByTestId("landing-top").className).toContain("[&>*]:min-w-0");
    expect(screen.getByTestId("bento-cards")).toHaveClass("min-w-0");
    expect(screen.getByTestId("bento-cards-grid").className).toContain("[&>*]:min-w-0");
    expect(screen.getByTestId("hero")).toHaveClass("min-w-0");
    expect(screen.getByRole("heading", { level: 1 })).toHaveClass("wrap-break-word");
  });

  it("uses no fixed pixel widths in the landing sources", () => {
    const files = ["Landing", "Hero", "BentoCards", "TrustSections", "HeroGrid", "Sections", "Header"];
    for (const f of files) {
      const src = readFileSync(resolve(process.cwd(), "src/landing", `${f}.tsx`), "utf8");
      expect(src, f).not.toMatch(/(^|[\s"'`:])(w|min-w)-\[\d+px\]/);
      expect(src, f).not.toMatch(/style=\{\{[^}]*width/);
    }
  });
});
