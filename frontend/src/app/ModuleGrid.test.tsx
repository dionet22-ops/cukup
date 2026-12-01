import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { ModuleGrid } from "./ModuleGrid";
import { MODULES } from "./modules";

function renderGrid() {
  return render(
    <MemoryRouter>
      <ModuleGrid />
    </MemoryRouter>,
  );
}

describe("ModuleGrid", () => {
  it("renders eight tiles in registry order", () => {
    renderGrid();
    expect(screen.getAllByRole("listitem")).toHaveLength(8);
    expect(MODULES.map((m) => m.id)).toEqual([
      "dapur", "belanja", "stok", "barangku", "jual", "uang", "tagihan", "tunda",
    ]);
  });

  it("puts the status in the accessible name of a soon tile and links available ones", () => {
    renderGrid();
    expect(screen.getByRole("button", { name: "Stok Rumah, segera" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dapur" })).toHaveAttribute("href", "/app/dapur");
    expect(screen.getByRole("link", { name: "Belanja, segera" })).toHaveAttribute("href", "/app/belanja");
  });

  it("links Barangku and Jual & Berbagi to their pages with no soon status (task 7.4)", () => {
    renderGrid();
    expect(screen.getByRole("link", { name: "Barangku" })).toHaveAttribute("href", "/app/barangku");
    expect(screen.getByRole("link", { name: "Jual & Berbagi" })).toHaveAttribute("href", "/app/jual");
    expect(screen.queryByRole("button", { name: /Barangku|Jual & Berbagi/ })).toBeNull();
    expect(MODULES.filter((m) => m.status === "soon").map((m) => m.id)).toEqual(["belanja", "stok", "tagihan"]);
  });

  it("opens and closes the Soon_Sheet", () => {
    renderGrid();
    fireEvent.click(screen.getByRole("button", { name: "Tagihan, segera" }));
    expect(screen.getByRole("dialog", { name: "Tagihan" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
