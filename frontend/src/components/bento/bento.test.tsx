import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";

import { languageStore } from "../../state/language";
import { Badge } from "../SourceBadge";
import { Island } from "./Island";
import { TabBar } from "./TabBar";
import { Tile } from "./Tile";

// vitest runs with css: false, so ?raw imports are empty; read the file directly.
const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");

beforeEach(() => {
  languageStore.set("id");
});

/** WCAG 2.x relative luminance of a #rrggbb color. */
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

function token(name: string): string | undefined {
  return new RegExp(`--${name}:\\s*([^;]+);`).exec(css)?.[1]?.trim();
}

describe("design tokens (index.css)", () => {
  it("defines the required tokens", () => {
    expect(token("font-sans")).toContain("Plus Jakarta Sans");
    expect(token("color-page")).toBe("#f4f3f1");
    expect(token("color-tile")).toBe("#ffffff");
    expect(token("color-island")).toBe("#0a0a0c");
    expect(token("radius-tile")).toBe("24px");
    expect(token("radius-pill")).toBe("999px");
    expect(token("spacing-tile-gap")).toBe("9px");
    for (const name of ["green", "coral", "graphite"]) {
      expect(token(`color-tile-${name}`)).toMatch(/^#[0-9a-f]{6}$/i);
    }
    // polish-v2 R12.4: the old accent tokens are gone, only green + coral + graphite remain.
    for (const name of ["blue", "purple", "teal"]) expect(token(`color-tile-${name}`)).toBeUndefined();
    expect(css).toMatch(/h1,[\s\S]*letter-spacing:\s*-0\.04em/);
    expect(css).toContain("--gradient-brand");
    expect(css).toContain("--gradient-gloss");
  });

  it.each(["green", "coral", "graphite"])(
    "white text on tile-%s has at least 4.5:1 contrast",
    (name) => {
      const color = token(`color-tile-${name}`);
      expect(color).toBeDefined();
      expect(contrast("#ffffff", color as string)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("white text on the Island has at least 4.5:1 contrast", () => {
    expect(contrast("#ffffff", token("color-island") as string)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("Tile", () => {
  it("renders the white variant", () => {
    render(<Tile>content</Tile>);
    const el = screen.getByText("content");
    expect(el).toHaveClass("bg-tile", "text-ink", "rounded-tile");
  });

  it.each(["green", "coral", "graphite"] as const)("renders the colored variant %s", (color) => {
    render(
      <Tile variant="colored" color={color}>
        content
      </Tile>,
    );
    const el = screen.getByText("content");
    expect(el).toHaveClass(`bg-tile-${color}`, "tile-gloss", "text-white");
  });

  it("renders the brand variant", () => {
    render(<Tile variant="brand">content</Tile>);
    expect(screen.getByText("content")).toHaveClass("bg-brand-gradient", "text-white");
  });

  it("renders a link tile with a 44px minimum target", () => {
    render(
      <MemoryRouter>
        <Tile to="/app/rencana">go</Tile>
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", { name: "go" });
    expect(link).toHaveAttribute("href", "/app/rencana");
    expect(link).toHaveClass("min-h-11", "min-w-11");
  });
});

describe("Island", () => {
  it("renders a black pill with a leading dot", () => {
    const { container } = render(<Island dot>Rp 1</Island>);
    expect(screen.getByText("Rp 1").parentElement).toHaveClass("bg-island", "text-white", "rounded-pill");
    expect(container.querySelector("span[aria-hidden='true']")).toHaveClass("rounded-full");
  });

  it("renders no dot by default", () => {
    const { container } = render(<Island>Rp 1</Island>);
    expect(container.querySelector("span[aria-hidden='true']")).toBeNull();
  });
});

describe("TabBar", () => {
  it("marks only the active tab white", () => {
    const tabs = [
      { id: "dapur", to: "/app", label: "Dapur" },
      { id: "pasar", to: "/app/pasar", label: "Pasar" },
    ];
    render(
      <MemoryRouter initialEntries={["/app/pasar"]}>
        <TabBar tabs={tabs} exactIds={["dapur"]} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "Pasar" })).toHaveClass("bg-white", "text-ink");
    expect(screen.getByRole("link", { name: "Pasar" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Dapur" })).not.toHaveClass("bg-white");
    expect(screen.getByRole("link", { name: "Dapur" })).toHaveClass("text-white");
  });
});

describe("Badge", () => {
  it.each([
    ["official", "resmi", "bg-badge-official-bg"],
    ["reference_estimate", "perkiraan", "bg-badge-reference-bg"],
    ["yours", "Punyamu", "bg-badge-yours-bg"],
  ] as const)("renders source %s with icon and text", (source, text, bg) => {
    render(<Badge source={source} />);
    const el = screen.getByText(text).closest("[data-badge]");
    expect(el).toHaveAttribute("data-badge", source);
    expect(el).toHaveClass(bg);
    expect(el?.querySelector("svg")).not.toBeNull();
  });
});
