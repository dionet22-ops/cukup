import { expect, test, type Page } from "@playwright/test";

// Touch-target and overflow check. Specs: bento-ui Requirement 4.11 and superapp-v1 task 8.3
// (Requirements 17.4, 17.5, 4.7): every interactive element is at least 44px by 44px, and there is no
// horizontal overflow, on the super-app screens at four viewports. Runs in the Demo_Slot on the static demo build.

const MIN = 44;

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
] as const;

const SUPERAPP_ROUTES = [
  "/app",
  "/app/dapur",
  "/app/daftar",
  "/app/tunda",
  "/app/belanja",
  "/app/barangku",
  "/app/jual",
] as const;

const SETTLE_TIMEOUT = 10_000;

test.use({ actionTimeout: SETTLE_TIMEOUT, navigationTimeout: SETTLE_TIMEOUT });

// Only links written inline inside running text (a paragraph) are excluded, because WCAG allows
// inline text links to be smaller than the target size. Standalone buttons, tabs and links
// (including links inside list items or tiles) are always checked.
const SELECTOR = 'button, a[href], [role="tab"], [role="button"]';

async function undersized(page: Page): Promise<string[]> {
  return page.evaluate(
    ({ selector, min }) => {
      const out: string[] = [];
      for (const el of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
        const style = getComputedStyle(el);
        if (style.visibility === "hidden" || style.display === "none") continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue; // not rendered, e.g. visually removed
        if (el.tagName === "A" && el.closest("p")) continue; // inline text link inside a paragraph
        if (r.width < min - 0.5 || r.height < min - 0.5) {
          const label = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40);
          out.push(`<${el.tagName.toLowerCase()}> "${label}" ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
      }
      return out;
    },
    { selector: SELECTOR, min: MIN },
  );
}

async function expectNoHorizontalScroll(page: Page, label: string) {
  const m = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(m.scroll, `${label}: documentElement.scrollWidth ${m.scroll} > viewport ${m.viewport}`).toBeLessThanOrEqual(m.viewport);
  expect(m.body, `${label}: body.scrollWidth ${m.body} > viewport ${m.viewport}`).toBeLessThanOrEqual(m.viewport);
}

async function expectTargets(page: Page, screen: string) {
  await page.waitForLoadState("networkidle");
  expect(await undersized(page), `undersized touch targets on ${screen}`).toEqual([]);
}

async function enterDemo(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("hero")).toBeVisible();
  await page.getByRole("button", { name: "Try the demo family" }).click();
  await expect(page).toHaveURL(/\/app\/?$/);
  await expect(page.getByTestId("demo-badge")).toBeVisible();
}

for (const vp of VIEWPORTS) {
  test.describe(`touch targets ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp });

    test("landing buttons and links are at least 44x44", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByTestId("hero")).toBeVisible();
      await expectTargets(page, `Landing @${vp.width}`);
    });

    test("super-app screens: targets at least 44x44 and no horizontal overflow (Demo_Slot)", async ({ page }) => {
      test.setTimeout(120_000);
      await enterDemo(page);

      for (const route of SUPERAPP_ROUTES) {
        // Client-side navigation keeps the Demo_Slot active (a full reload could drop it).
        await page.evaluate((to) => {
          window.history.pushState({}, "", to);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }, route);
        await expect(page.getByTestId("demo-badge")).toBeVisible();

        const label = `${route} @${vp.width}`;
        await expectTargets(page, label);
        await expectNoHorizontalScroll(page, label);
      }
    });
  });
}
