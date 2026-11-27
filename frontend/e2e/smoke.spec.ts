import { expect as baseExpect, test, type Page } from "@playwright/test";

// polish-v2 task 9.2 (Requirements 15.1, 15.2, 3.10, 9.8, 9.9).
// Demo journey, Demo_Slot only: landing -> "Try the demo family" -> Bulan ini -> "Lihat perubahan"
// -> accept -> tempe on the family shopping list -> "Batalkan" -> tempe gone, totals back to baseline.
// Needs the frontend (and the backend it proxies to) started by hand; see playwright.config.ts.

const STEP_TIMEOUT = 10_000;
const expect = baseExpect.configure({ timeout: STEP_TIMEOUT });

test.use({ actionTimeout: STEP_TIMEOUT, navigationTimeout: STEP_TIMEOUT });

const PERSONAL_KEY = /^cukup\.(profile|swaps|wishlist|overrides)\./;

/** Every personal (non-demo) storage entry, as key -> raw value. */
async function personalStorage(page: Page): Promise<Record<string, string | null>> {
  return page.evaluate((source) => {
    const re = new RegExp(source);
    const out: Record<string, string | null> = {};
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && re.test(key)) out[key] = window.localStorage.getItem(key);
    }
    return out;
  }, PERSONAL_KEY.source);
}

const money = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();

async function openRencana(page: Page) {
  await page.getByRole("link", { name: "Lihat perubahan" }).click();
  await expect(page.getByTestId("rencana-total")).toBeVisible();
}

async function openMingguShop(page: Page) {
  await page.locator('a[href="/app/minggu"]').first().click();
  await page.getByTestId("minggu-view-shop").click();
  await expect(page.getByTestId("minggu-shop")).toBeVisible();
}

function shopTotal(page: Page) {
  return page.getByTestId("minggu-shop").locator("p").filter({ hasText: /^Total belanja\s*Rp/ });
}

test("demo family: accept the tempe swap, see it on the shopping list, undo it", async ({ page }) => {
  test.setTimeout(120_000);

  // Landing and the personal storage baseline (nothing personal may be created or changed).
  await page.goto("/");
  await expect(page.getByTestId("hero")).toBeVisible();
  const personalBefore = await personalStorage(page);

  // Try the demo family -> Demo_Slot, badge visible.
  await page.getByRole("button", { name: "Try the demo family" }).click();
  await expect(page).toHaveURL(/\/app\/?$/);
  await expect(page.getByTestId("demo-badge")).toContainText("Contoh fiktif");
  await expect(page.getByRole("heading", { name: "Bulan ini" }).first()).toBeVisible();

  // Lihat perubahan: preview only, record the baseline total.
  await openRencana(page);
  await expect(page.getByTestId("preview-label")).toBeVisible();
  const baselinePlanTotal = money(await page.getByTestId("rencana-total").textContent());
  expect(baselinePlanTotal).toMatch(/Rp/);

  // Baseline shopping total (no tempe change yet).
  await page.goBack();
  await openMingguShop(page);
  await expect(shopTotal(page)).toBeVisible();
  const baselineShopTotal = money(await shopTotal(page).textContent());
  const baselineTempe = await page.getByTestId("shop-tempe").count();

  // Terima perubahan.
  await page.goBack();
  await openRencana(page);
  await page.getByRole("button", { name: "Terima perubahan" }).click();
  await expect(page.getByRole("button", { name: "Batalkan" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Perubahan diterapkan" })).toBeVisible();

  // Minggu Belanja: at least one tempe line with its family quantity.
  await page.goBack();
  await openMingguShop(page);
  const tempeLines = page.getByTestId("shop-tempe");
  await expect(tempeLines.first()).toBeVisible();
  expect(await tempeLines.count()).toBeGreaterThanOrEqual(1);
  await expect(tempeLines.first()).toContainText(/\d[\d.,\s]*(g|ml|pcs)\s*·\s*untuk keluarga/);
  expect(await tempeLines.count()).toBeGreaterThan(baselineTempe);

  // Batalkan: tempe lines gone, totals back to baseline. After accepting, Bulan ini no longer shows
  // the suggestion card, so open Rencana directly (this also checks the decision survives a reload).
  await page.goto("/app/rencana");
  await expect(page.getByTestId("rencana-total")).toBeVisible();
  await page.getByRole("button", { name: "Batalkan" }).click();
  await expect(page.getByRole("button", { name: "Terima perubahan" })).toBeVisible();
  await expect(page.getByTestId("rencana-total")).toHaveText(baselinePlanTotal);

  await page.goto("/app/minggu");
  await page.getByTestId("minggu-view-shop").click();
  await expect(page.getByTestId("minggu-shop")).toBeVisible();
  await expect(page.getByTestId("shop-tempe")).toHaveCount(0);
  await expect(shopTotal(page)).toHaveText(baselineShopTotal);

  // Still the Demo_Slot, and no personal key was created or changed.
  await expect(page.getByTestId("demo-badge")).toContainText("Contoh fiktif");
  expect(await personalStorage(page)).toEqual(personalBefore);
});
