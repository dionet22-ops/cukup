/**
 * polish-v2 task 7.5, Requirement 7.5: switching language translates the current screen
 * (menus, badges, names, errors, helper text) within 300 ms, keeps the user on the same screen
 * and keeps unsaved input.
 */

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { dictionaries } from "../i18n";
import { configureApi } from "../lib/api";
import { languageStore } from "../state/language";
import { profileStore } from "../state/profile";
import { demoProfile, findEntry, liveFetch, bundleText } from "../test/bundle";
import { renderApp } from "../test/render";

const BUDGET_MS = 300;

/** Click the header language toggle and return how long the UI took to show the new language. */
async function switchLanguage(label: string): Promise<number> {
  const toggle = screen.getByRole("button", { name: label });
  const start = performance.now();
  await userEvent.click(toggle);
  return performance.now() - start;
}

function setup(route: string) {
  languageStore.set("id");
  configureApi({ fetch: liveFetch(), offlineOnly: false });
  profileStore.set(demoProfile());
  return renderApp(route);
}

describe("language switching (Requirement 7.5)", () => {
  it("Tunda: translates menus, helper text and errors, keeps the screen and unsaved input", async () => {
    setup("/app/tunda");
    await screen.findByRole("heading", { name: dictionaries.id["tunda.title"] });

    // Unsaved input plus a validation error (name missing) in Indonesian.
    await userEvent.type(screen.getByLabelText(dictionaries.id["tunda.price"]!), "abc");
    await userEvent.click(screen.getByRole("button", { name: dictionaries.id["tunda.addButton"]! }));
    const alerts = screen.getAllByRole("alert").map((a) => a.textContent);
    expect(alerts).toContain(dictionaries.id["tunda.nameError"]);
    expect(alerts).toContain(dictionaries.id["tunda.priceError"]);

    const elapsed = await switchLanguage(dictionaries.id["lang.switch"]!);
    expect(elapsed).toBeLessThan(BUDGET_MS);

    // Same screen: Tunda heading, Tunda tab still the active one.
    expect(screen.getByRole("heading", { name: dictionaries.en["tunda.title"] })).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: dictionaries.en["nav.main"] });
    const active = nav.querySelector('a[aria-current="page"]');
    expect(active).toHaveTextContent(dictionaries.en["tabs.tunda"]!);
    expect(within(nav).getAllByRole("link").map((a) => a.textContent)).toEqual([
      dictionaries.en["tabs.dapur"],
      dictionaries.en["tabs.pasar"],
      dictionaries.en["tabs.uang"],
      dictionaries.en["tabs.tunda"],
    ]);

    // Helper text, labels and visible errors are now English.
    expect(screen.getByText(dictionaries.en["tunda.subtitle"]!)).toBeInTheDocument();
    const alertsEn = screen.getAllByRole("alert").map((a) => a.textContent);
    expect(alertsEn).toContain(dictionaries.en["tunda.nameError"]);
    expect(alertsEn).toContain(dictionaries.en["tunda.priceError"]);
    expect(alertsEn).not.toContain(dictionaries.id["tunda.nameError"]);
    expect(screen.queryByText(dictionaries.id["tunda.subtitle"]!)).toBeNull();

    // Unsaved input retained.
    expect(screen.getByLabelText(dictionaries.en["tunda.price"]!)).toHaveValue("abc");

    // Typing continues after the switch, and the text survives a switch back.
    await userEvent.type(screen.getByLabelText(dictionaries.en["tunda.name"]!), "Sepatu");
    const back = await switchLanguage(dictionaries.en["lang.switch"]!);
    expect(back).toBeLessThan(BUDGET_MS);
    expect(screen.getByRole("heading", { name: dictionaries.id["tunda.title"] })).toBeInTheDocument();
    expect(screen.getByLabelText(dictionaries.id["tunda.name"]!)).toHaveValue("Sepatu");
    expect(screen.getByLabelText(dictionaries.id["tunda.price"]!)).toHaveValue("abc");
  });

  it("Pasar: translates badges, ingredient names and an open price sheet with its error and input", async () => {
    setup("/app/pasar");
    await screen.findByRole("heading", { name: dictionaries.id["pasar.title"] });
    const upList = await screen.findByTestId("movers-up");
    const rowsBefore = within(upList).getAllByRole("listitem");
    expect(rowsBefore.length).toBeGreaterThan(0);

    // Pick a mover whose Indonesian and English display names differ.
    const [, entry] = findEntry("GET /api/v1/commodities");
    const commodities = (JSON.parse(bundleText(entry.file)) as {
      commodities: { id: string; name_id: string; name_en: string }[];
    }).commodities;
    const differing = new Map(commodities.filter((c) => c.name_id !== c.name_en).map((c) => [c.name_id, c.name_en]));
    const row = rowsBefore.find((r) => [...differing.keys()].some((n) => r.textContent?.includes(n)));
    expect(row, "a mover with differing id/en names").toBeDefined();
    const nameId = [...differing.keys()].find((n) => row!.textContent?.includes(n))!;
    const nameEn = differing.get(nameId)!;

    const badgeBefore = row!.querySelector("[data-badge]")!;
    const source = badgeBefore.getAttribute("data-badge") as "official" | "reference_estimate" | "yours";
    expect(badgeBefore).toHaveTextContent(dictionaries.id[`badge.${source}`]!);

    // Open the price sheet and type an invalid price, so an error and unsaved input exist.
    await userEvent.click(within(row!).getByRole("button", { name: new RegExp(dictionaries.id["pasar.changePrice"]!) }));
    const dialog = await screen.findByRole("dialog");
    const input = within(dialog).getByLabelText(dictionaries.id["harga.input"]!);
    await userEvent.type(input, "12x");
    expect(within(dialog).getByText(dictionaries.id["harga.priceInvalid"]!)).toBeInTheDocument();

    const elapsed = await switchLanguage(dictionaries.id["lang.switch"]!);
    expect(elapsed).toBeLessThan(BUDGET_MS);

    // Same screen and same sheet.
    expect(screen.getByRole("heading", { name: dictionaries.en["pasar.title"] })).toBeInTheDocument();
    const dialogEn = screen.getByRole("dialog");
    expect(within(dialogEn).getByRole("heading", { name: dictionaries.en["harga.title"] })).toBeInTheDocument();
    expect(within(dialogEn).getByText(dictionaries.en["harga.priceInvalid"]!)).toBeInTheDocument();
    expect(within(dialogEn).getByText(dictionaries.en["harga.help"]!)).toBeInTheDocument();
    expect(within(dialogEn).getByLabelText(dictionaries.en["harga.input"]!)).toHaveValue("12x");

    // Section titles, names and badges on the page behind the sheet.
    const upEn = screen.getByTestId("movers-up");
    expect(within(upEn).getAllByRole("listitem").length).toBe(rowsBefore.length);
    expect(screen.getByRole("heading", { name: dictionaries.en["pasar.up"] })).toBeInTheDocument();
    expect(upEn).toHaveTextContent(nameEn);
    expect(upEn).not.toHaveTextContent(nameId);
    const badgesEn = [...upEn.querySelectorAll(`[data-badge="${source}"]`)];
    expect(badgesEn.length).toBeGreaterThan(0);
    for (const b of badgesEn) expect(b).toHaveTextContent(dictionaries.en[`badge.${source}`]!);
  });
});
