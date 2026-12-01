import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { Beranda } from "./Beranda";
import { ClockContext } from "./clock";
import { greeting } from "./greeting";

function renderAt(hour: number) {
  return render(
    <ClockContext.Provider value={() => new Date(2026, 10, 27, hour, 0, 0)}>
      <MemoryRouter>
        <Beranda />
      </MemoryRouter>
    </ClockContext.Provider>,
  );
}

describe("greeting", () => {
  it("matches the band edges", () => {
    expect([3, 4, 10, 11, 14, 15, 17, 18, 0].map(greeting)).toEqual([
      "malam", "pagi", "pagi", "siang", "siang", "sore", "sore", "malam", "malam",
    ]);
  });
});

describe("Beranda", () => {
  it("shows greeting, question, one hero action and the grid", () => {
    renderAt(8);
    expect(screen.getByRole("heading", { name: "Selamat pagi" })).toBeInTheDocument();
    expect(screen.getByText("Apa yang ingin kamu atur hari ini?")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Buka Dapur" })).toHaveAttribute("href", "/app/dapur");
    // The app shell header and Bottom_Nav carry Profil; Beranda has no second header (batch 1 item 6a).
    expect(screen.queryByRole("link", { name: "Profil" })).toBeNull();
    expect(screen.getAllByRole("listitem")).toHaveLength(8);
    expect(screen.queryByText("Contoh fiktif")).toBeNull();
  });
});
