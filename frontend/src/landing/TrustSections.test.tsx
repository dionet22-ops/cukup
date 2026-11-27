import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Roadmap, StepsLine, TRUST_STATEMENTS, TrustStrip } from "./TrustSections";

describe("trust strip, steps and roadmap (polish-v2 8.3)", () => {
  it("shows exactly the three trust statements", () => {
    render(<TrustStrip />);
    const items = within(screen.getByTestId("trust-strip")).getAllByRole("listitem");
    expect(items.map((i) => i.textContent)).toEqual([
      "Official prices, clearly sourced",
      "Calculated by code. Explained by AI.",
      "Your local prices can override estimates",
    ]);
    expect(TRUST_STATEMENTS).toHaveLength(3);
  });

  it("shows the three-step line", () => {
    render(<StepsLine />);
    expect(screen.getByTestId("steps-line").textContent).toBe("Understand \u2192 Choose \u2192 Shop");
  });

  it("renders the roadmap with a heading smaller than the hero size", () => {
    render(<Roadmap />);
    const h = screen.getByRole("heading", { name: "Roadmap" });
    expect(h.className).toContain("text-xl");
    expect(h.className).not.toMatch(/text-[3-9]xl/);
  });

  it("makes no traction, user count, result or rubric claims", () => {
    const { container } = render(
      <>
        <TrustStrip />
        <StepsLine />
        <Roadmap />
      </>,
    );
    expect(container.textContent ?? "").not.toMatch(/\d|users|customers|rubric|judges|saved families|trusted by/i);
  });
});
