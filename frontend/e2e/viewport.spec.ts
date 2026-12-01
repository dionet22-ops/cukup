import { expect, test, type Page } from "@playwright/test";

// polish-v2 task 9.3 (Requirements 5.3, 5.4, 5.10).
// No horizontal scroll at four viewports on the landing and every router route, run in the Demo_Slot,
// and large money amounts (Rp1.000.000 and up) are not clipped.
// Needs the frontend (and the backend it proxies to) started by hand; see playwright.config.ts.

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
] as const;

// Router routes from src/App.tsx. "/app/hidangan/:recipeId" is resolved at runtime from a real link.
// superapp-v1 task 8.3 (Requirements 17.4, 17.5, 4.7): the seven super-app screens come first.
const APP_ROUTES = [
  "/app",
  "/app/dapur",
  "/app/daftar",
  "/app/tunda",
  "/app/belanja",
  "/app/barangku",
  "/app/jual",
  "/app/rencana",
  "/app/minggu",
  "/app/pasar",
  "/app/dompet",
  "/app/pengaturan",
];

const SETTLE_TIMEOUT = 10_000;
const LARGE_AMOUNT = 1_000_000;

test.use({ actionTimeout: SETTLE_TIMEOUT, navigationTimeout: SETTLE_TIMEOUT });

async function expectNoHorizontalScroll(page: Page, label: string) {
  const m = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(m.scroll, `${label}: documentElement.scrollWidth ${m.scroll} > viewport ${m.viewport}`).toBeLessThanOrEqual(m.viewport);
  expect(m.body, `${label}: body.scrollWidth ${m.body} > viewport ${m.viewport}`).toBeLessThanOrEqual(m.viewport);
}

/** Rupiah MoneyText elements with an amount >= Rp1.000.000 whose content is wider than its box. */
async function clippedLargeAmounts(page: Page, min: number): Promise<string[]> {
  return page.evaluate((threshold) => {
    const bad: string[] = [];
    document.querySelectorAll<HTMLElement>("[data-money='rupiah']").forEach((el) => {
      const digits = (el.textContent ?? "").replace(/\D/g, "");
      if (!digits || Number(digits) < threshold) return;
      if (el.scrollWidth > el.clientWidth) bad.push(`${el.textContent} (scrollWidth ${el.scrollWidth} > clientWidth ${el.clientWidth})`);
    });
    return bad;
  }, min);
}

async function enterDemo(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("hero")).toBeVisible();
  await page.getByRole("button", { name: "Try the demo family" }).click();
  await expect(page).toHaveURL(/\/app\/?$/);
  await expect(page.getByTestId("demo-badge")).toBeVisible();
}

for (const vp of VIEWPORTS) {
  test.describe(`viewport ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp });

    test("landing has no horizontal scroll", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByTestId("hero")).toBeVisible();
      await expectNoHorizontalScroll(page, `/ @${vp.width}`);
    });

    test("every app route has no horizontal scroll and no clipped large amounts (Demo_Slot)", async ({ page }) => {
      test.setTimeout(120_000);
      await enterDemo(page);

      const routes = [...APP_ROUTES];
      const detail = await page.locator('a[href*="/app/hidangan/"]').first().getAttribute("href");
      if (detail) routes.push(detail);

      for (const route of routes) {
        // Client-side navigation keeps the Demo_Slot active (a full reload could drop it).
        await page.evaluate((to) => {
          window.history.pushState({}, "", to);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }, route);
        await expect(page.getByTestId("demo-badge")).toBeVisible();
        await page.waitForLoadState("networkidle");

        const label = `${route} @${vp.width}`;
        await expectNoHorizontalScroll(page, label);
        expect(await clippedLargeAmounts(page, LARGE_AMOUNT), `${label}: clipped money`).toEqual([]);
      }
    });
  });
}
