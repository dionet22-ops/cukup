import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DishImage } from "./DishImage";
import { AppIcon, type AppIconName } from "./icons";

describe("DishImage", () => {
  it("requests the webp for the recipe id", () => {
    render(<DishImage recipeId="sayur_asam" alt="Sayur asam" />);
    expect(screen.getByRole("img", { name: "Sayur asam" })).toHaveAttribute("src", "/dishes/sayur_asam.webp");
    expect(screen.queryByTestId("placeholder-art")).toBeNull();
  });

  it("falls back to Placeholder_Art when the image fails to load", () => {
    render(<DishImage recipeId="missing_dish" alt="Menu" tags={["egg"]} />);
    fireEvent.error(screen.getByRole("img", { name: "Menu" }));
    expect(screen.getByTestId("placeholder-art")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Menu" })).toBeNull();
  });
});

describe("AppIcon", () => {
  it("renders every module and nav icon", () => {
    const names: AppIconName[] = [
      "dapur", "belanja", "stok-rumah", "barangku", "jual-berbagi", "uang",
      "tagihan", "tunda", "beranda", "daftar", "profil",
    ];
    for (const name of names) {
      const { container, unmount } = render(<AppIcon name={name} />);
      expect(container.querySelector("svg")).not.toBeNull();
      unmount();
    }
  });
});
