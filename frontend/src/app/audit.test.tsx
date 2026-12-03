/** polish-v2 task 7.7: snapshot hash only in the Audit_View, one badge per price (Requirements 8.4, 8.5). */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Badge } from "../components/SourceBadge";
import { configureApi } from "../lib/api";
import { demoHouseholdResponse } from "../lib/schemas";
import { demoExtrasFromHousehold, enterDemo, exitDemo } from "../state/demoSlot";
import { profileStore } from "../state/profile";
import { bundleIndex, bundleJson, demoProfile, liveFetch } from "../test/bundle";
import { Minggu } from "../microapps/dapur/Minggu";
import { renderApp, renderElement } from "../test/render";
import { auditStore } from "../state/audit";

const PRICE_BADGES = "[data-badge='official'], [data-badge='reference_estimate'], [data-badge='yours']";

describe("Audit_View and badges", () => {
  it.each(["/app", "/app/rencana", "/app/dapur", "/app/dapur?tab=jadwal", "/app/dompet", "/app/pasar"])(
    "main screen %s does not show the snapshot hash",
    async (route) => {
      configureApi({ fetch: liveFetch(), offlineOnly: false });
      profileStore.set(demoProfile());
      auditStore.set([]);
      const { container } = renderApp(route);
      await screen.findByRole("navigation", { name: "Navigasi utama" });
      await new Promise((resolve) => setTimeout(resolve, 150));
      expect(container).not.toHaveTextContent(bundleIndex.price_snapshot_now);
      expect(container).not.toHaveTextContent(bundleIndex.price_snapshot_prev);
      expect(container.querySelector("[data-testid='audit-footer']")).toBeNull();
    },
  );

  it("the landing page does not show the snapshot hash", async () => {
    const { container } = renderApp("/");
    await screen.findByRole("heading", { name: "Downgrade the bill, not your life." });
    expect(container).not.toHaveTextContent(bundleIndex.price_snapshot_now);
  });

  it("renders exactly one price badge per Badge, also when the data is stale", () => {
    const { container } = render(
      <>
        <Badge source="official" stale />
        <Badge source="reference_estimate" />
        <Badge source="yours" stale />
      </>,
    );
    expect(container.querySelectorAll(PRICE_BADGES)).toHaveLength(3);
  });

  it("every shopping line on Minggu has exactly one price badge", async () => {
    // Minggu Belanja is the Needs_List of the Saved_Schedule (batch 1 item 3): use the demo schedule.
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    const demo = demoHouseholdResponse.parse(bundleJson("GET /api/v1/demo/household")).household;
    enterDemo(demoProfile(), demoExtrasFromHousehold(demo));
    // buku-resep R3.2: /app/minggu redirects to Dapur > Jadwal; the Minggu component is rendered directly.
    renderElement(<Minggu />, "/app/minggu");
    await userEvent.click(await screen.findByTestId("minggu-view-shop"));
    const shop = await screen.findByTestId("minggu-needs");
    await screen.findAllByTestId(/^daftar-line-/, {}, { timeout: 5000 });
    const lines = shop.querySelectorAll("[data-testid^='daftar-line-']");
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line.querySelectorAll(PRICE_BADGES)).toHaveLength(1);
    exitDemo();
  });
});
