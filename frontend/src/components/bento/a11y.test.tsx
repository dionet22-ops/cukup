/**
 * polish-v2 task 6.9 (Requirements 5.9, 12.6, 12.8): contrast of text and control-border tokens,
 * focus ring, and the black pill's single-line rule.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Island, ISLAND_MAX_CHARS } from "./Island";

const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");

function token(name: string): string {
  return new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css)?.[1] ?? "";
}

function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

function contrast(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("contrast tokens", () => {
  const backgrounds = ["tile", "page", "brand-soft"];

  it.each(["ink", "ink-soft", "ink-muted", "up", "down", "brand"])("text-%s is at least 4.5:1 on cards and page", (name) => {
    for (const bg of backgrounds) {
      expect(contrast(token(name), token(bg)), `${name} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("interactive control borders (edge) are at least 3:1 on white and the page", () => {
    for (const bg of ["tile", "page"]) {
      expect(contrast(token("edge"), token(bg))).toBeGreaterThanOrEqual(3);
    }
  });

  it("the focus ring uses the green action colour at 3px", () => {
    expect(css).toMatch(/:focus-visible\s*{[^}]*outline:\s*3px solid var\(--color-brand\)/);
    expect(contrast(token("brand"), token("tile"))).toBeGreaterThanOrEqual(3);
  });
});

describe("Island (black pill)", () => {
  it("keeps text on one line and stays within the limit", () => {
    render(<Island>Rp 1.250.000</Island>);
    const pill = screen.getByText("Rp 1.250.000").parentElement;
    expect(pill).toHaveClass("whitespace-nowrap", "min-h-11");
    expect("Rp 1.250.000".length).toBeLessThanOrEqual(ISLAND_MAX_CHARS);
  });
});
