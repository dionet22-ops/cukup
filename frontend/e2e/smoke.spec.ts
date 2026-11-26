import { expect, test } from "@playwright/test";

// Demo journey on the static demo build (no backend). Spec: bento-ui, Requirement 20.2.
test("landing to demo family, accept a swap, tempe on the shopping list", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Open the app" }).click();

  // No profile yet: the app asks to start, and the fictional demo family fills the answers.
  await page.getByRole("button", { name: "Pakai keluarga demo" }).click();
  await page.getByRole("button", { name: "Selesai" }).click();

  // Bulan ini
  await expect(page.getByRole("heading", { name: "Bulan ini" }).first()).toBeVisible();

  // Rencana: accept the suggested swap
  await page.getByRole("link", { name: /Lihat rencana bulan ini/ }).click();
  await page.getByRole("button", { name: "Terima" }).first().click();
  await expect(page.getByRole("button", { name: "Batalkan" }).first()).toBeVisible();

  // Minggu ini: shopping list now contains tempe
  await page.goBack();
  await page.locator('a[href="/app/minggu"]').first().click();
  await page.getByRole("button", { name: "Belanja" }).or(page.getByRole("tab", { name: "Belanja" })).first().click();
  await expect(page.getByText(/tempe/i).first()).toBeVisible();
});
