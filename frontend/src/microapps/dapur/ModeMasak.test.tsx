/** spec buku-resep R5 (task 5): one step per screen, prev/next, keyboard, Selesai back to the detail. */

import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { configureApi } from "../../lib/api";
import { profileStore } from "../../state/profile";
import { demoProfile, liveFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";

afterEach(() => profileStore.set(null));

function setup(route = "/app/hidangan/telur_balado/masak") {
  configureApi({ fetch: liveFetch(), offlineOnly: false });
  profileStore.set(demoProfile());
  renderApp(route);
}

describe("Mode masak", () => {
  it("starts on step 1 of 4 with progress, a disabled Sebelumnya and a close link", async () => {
    setup();
    expect(await screen.findByTestId("masak-step-title")).toHaveTextContent("Rebus telur");
    expect(screen.getByTestId("masak-step-label")).toHaveTextContent("Langkah 1 dari 4");
    const bar = screen.getByRole("progressbar", { name: "Langkah 1 dari 4" });
    expect(bar).toHaveAttribute("aria-valuenow", "1");
    expect(bar).toHaveAttribute("aria-valuemax", "4");
    expect(screen.getByRole("button", { name: "Sebelumnya" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Tutup mode masak" })).toHaveAttribute(
      "href",
      "/app/hidangan/telur_balado?view=cara",
    );
    expect(screen.getByText("Berikutnya · langkah 2")).toBeInTheDocument();
  });

  it("moves forward and back with the buttons and moves focus to the new step", async () => {
    setup();
    await screen.findByTestId("masak-step-title");
    await userEvent.click(screen.getByRole("button", { name: /^Langkah berikutnya/ }));
    expect(screen.getByTestId("masak-step-title")).toHaveTextContent("Haluskan bumbu");
    expect(screen.getByTestId("masak-step-label")).toHaveTextContent("Langkah 2 dari 4");
    expect(screen.getByTestId("masak-step-title")).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Sebelumnya" }));
    expect(screen.getByTestId("masak-step-title")).toHaveTextContent("Rebus telur");
  });

  it("supports arrow keys and ends with Selesai, which returns to the detail on Cara masak", async () => {
    setup();
    await screen.findByTestId("masak-step-title");
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(screen.getByTestId("masak-step-title")).toHaveTextContent("Masukkan telur");
    expect(screen.queryByRole("button", { name: /^Langkah berikutnya/ })).toBeNull();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByTestId("masak-step-label")).toHaveTextContent("Langkah 4 dari 4");
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByTestId("masak-step-title")).toHaveTextContent("Tumis bumbu");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.click(screen.getByRole("button", { name: "Selesai" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Telur Balado" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Cara masak" })).toHaveAttribute("aria-selected", "true");
  });

  it("opens a deep-linked step and ignores out-of-range values", async () => {
    setup("/app/hidangan/telur_balado/masak?step=3");
    expect(await screen.findByTestId("masak-step-title")).toHaveTextContent("Tumis bumbu");
  });

  it("falls back to step 1 for an out-of-range step", async () => {
    setup("/app/hidangan/telur_balado/masak?step=9");
    expect(await screen.findByTestId("masak-step-title")).toHaveTextContent("Rebus telur");
  });
});
