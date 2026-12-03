/** buku-resep batch B: the shared Card, Tabs, StatCard and SectionTitle. */

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { Card, SectionTitle, StatCard, Tabs } from "./ui";

function Harness() {
  const [value, setValue] = useState<"a" | "b" | "c">("a");
  return (
    <>
      <Tabs
        idPrefix="t"
        label="Bagian"
        value={value}
        onChange={setValue}
        tabs={[
          { id: "a", label: "Resep" },
          { id: "b", label: "Jadwal" },
          { id: "c", label: "Harga & tukar" },
        ]}
      />
      <p data-testid="current">{value}</p>
    </>
  );
}

describe("Tabs", () => {
  it("marks one tab selected, with roving tabindex and ids for the panels", () => {
    render(<Harness />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => [t.textContent, t.getAttribute("aria-selected"), t.getAttribute("tabindex")])).toEqual([
      ["Resep", "true", "0"],
      ["Jadwal", "false", "-1"],
      ["Harga & tukar", "false", "-1"],
    ]);
    expect(tabs[1]).toHaveAttribute("id", "t-tab-b");
    expect(tabs[1]).toHaveAttribute("aria-controls", "t-panel-b");
    expect(screen.getByRole("tablist", { name: "Bagian" })).toBeInTheDocument();
  });

  it("moves with the arrow keys, wraps around and moves focus", async () => {
    render(<Harness />);
    const tabs = screen.getAllByRole("tab");
    tabs[0]!.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByTestId("current")).toHaveTextContent("c");
    expect(tabs[2]).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByTestId("current")).toHaveTextContent("a");
    expect(tabs[0]).toHaveFocus();
  });

  it("changes on click and every tab is at least 44 px high", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("tab", { name: "Jadwal" }));
    expect(screen.getByTestId("current")).toHaveTextContent("b");
    for (const tab of screen.getAllByRole("tab")) expect(tab.className).toContain("min-h-11");
  });
});

describe("Card", () => {
  it("renders a titled section with the 20 px radius and the tone", () => {
    render(
      <Card title="Judul" tone="peach" data-testid="card">
        isi
      </Card>,
    );
    const card = screen.getByTestId("card");
    expect(card.className).toContain("rounded-[20px]");
    expect(card.className).toContain("bg-peach");
    expect(within(card).getByRole("heading", { level: 2, name: "Judul" })).toBeInTheDocument();
  });

  it("a dashed card has no fill", () => {
    render(
      <Card dashed data-testid="card">
        kosong
      </Card>,
    );
    const card = screen.getByTestId("card");
    expect(card.className).toContain("border-dashed");
    expect(card.className).not.toContain("bg-card");
  });
});

describe("StatCard and SectionTitle", () => {
  it("shows the value over the label", () => {
    render(<StatCard testId="s" value={3} label="menunggu" tone="sage" />);
    expect(screen.getByTestId("s")).toHaveTextContent(/^3\s*menunggu$/);
  });

  it("renders the heading level asked for, with a decorative dot", () => {
    const { container } = render(
      <SectionTitle level={4} dotClass="bg-tile-coral">
        Protein hewani
      </SectionTitle>,
    );
    expect(screen.getByRole("heading", { level: 4, name: "Protein hewani" })).toBeInTheDocument();
    expect(container.querySelector("[aria-hidden='true'].bg-tile-coral")).not.toBeNull();
  });
});
