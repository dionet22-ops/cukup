import { expect as baseExpect, test, type Page } from "@playwright/test";

// superapp-v1 task 9.2 (Requirement 20.3): Belanja (closed page), Tunda and Barangku / Jual & Berbagi.
// All flows run in the Demo_Slot. Needs the frontend (and the backend it proxies to) started by hand;
// see playwright.config.ts.

const STEP_TIMEOUT = 10_000;
const expect = baseExpect.configure({ timeout: STEP_TIMEOUT });

test.use({ actionTimeout: STEP_TIMEOUT, navigationTimeout: STEP_TIMEOUT });

async function enterDemo(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("hero")).toBeVisible();
  await page.getByRole("button", { name: "Try the demo family" }).click();
  await expect(page).toHaveURL(/\/app\/?$/);
  await expect(page.getByTestId("demo-badge")).toContainText("Contoh fiktif");
}

test.describe("Belanja", () => {
  for (const path of ["belanja", "keranjang", "cart", "checkout", "bayar"]) {
    test(`/app/${path} shows the closed page with honest Segera copy and no checkout`, async ({ page }) => {
      await enterDemo(page);
      await page.goto(`/app/${path}`);

      const closed = page.getByTestId("belanja-page");
      await expect(closed).toBeVisible();
      await expect(closed.getByRole("heading", { level: 1, name: "Belanja" })).toBeVisible();
      await expect(closed).toContainText("Segera");
      await expect(closed).toContainText("belum ada dan belum berjalan");
      await expect(closed).toContainText("Cukup tidak punya kerja sama dengan toko mana pun");

      // No checkout: no button, no price, no cart. The only action is the link to the needs list.
      await expect(closed.getByRole("button")).toHaveCount(0);
      await expect(closed).not.toContainText("Rp");
      await expect(closed.getByRole("link")).toHaveCount(1);
      await expect(closed.getByRole("link", { name: "Buka daftar kebutuhan" })).toHaveAttribute("href", "/app/daftar");
    });
  }
});

test.describe("Tunda", () => {
  test("a wish with an https link gets a 7-day cooling label; Tidak jadi is not counted", async ({ page }) => {
    test.setTimeout(120_000);
    // A controlled clock lets the 7 days pass without waiting. It keeps ticking after the install.
    await page.clock.install({ time: new Date("2026-11-02T08:00:00") });
    await enterDemo(page);
    await page.goto("/app/tunda");
    await expect(page.getByRole("heading", { level: 1, name: "Tunda Dulu" })).toBeVisible();

    await page.getByLabel("Nama barang").fill("Rice cooker");
    await page.getByLabel("Harga (Rp)").fill("450000");
    await page.getByLabel(/Tautan toko/).fill("https://example.com/rice-cooker");
    await page.getByRole("button", { name: "Tambah", exact: true }).click();

    // Cooling label, 7 days, counted as waiting.
    await expect(page.getByRole("heading", { level: 3, name: "Rice cooker" })).toBeVisible();
    await expect(page.getByTestId("tunda-status")).toHaveText("Masa tunggu");
    await expect(page.getByText("7 hari lagi")).toBeVisible();
    await expect(page.getByTestId("tunda-stat-waiting")).toHaveText(/^1\s*menunggu$/);

    // The detail keeps the stored link; the link input was cleared after saving.
    await page.getByRole("button", { name: "Lihat detail Rice cooker" }).click();
    await expect(page.getByTestId("tunda-detail")).toBeVisible();
    await expect(page.getByTestId("tunda-detail-link")).toHaveAttribute("href", "https://example.com/rice-cooker");
    await expect(page.getByTestId("tunda-detail-status")).toHaveText("Masa tunggu");
    await page.getByRole("button", { name: "Kembali ke daftar" }).click();

    // Eight days later the wish is ready to decide. Opening the detail renders with the new time.
    await page.clock.setSystemTime(new Date("2026-11-10T08:00:00"));
    await page.getByRole("button", { name: "Lihat detail Rice cooker" }).click();
    await expect(page.getByTestId("tunda-detail-status")).toHaveText("Siap dipertimbangkan");
    await page.getByRole("button", { name: "Tidak jadi" }).click();
    await expect(page.getByTestId("tunda-detail-status")).toHaveText("Tidak jadi");
    await expect(page.getByTestId("tunda-detail-note")).toContainText("harganya tidak dihitung sebagai tabungan");

    // Back in the list: nothing is waiting, the wish sits under "Tidak jadi" and is no longer a counted card.
    await page.getByRole("button", { name: "Kembali ke daftar" }).click();
    await expect(page.getByTestId("tunda-stat-waiting")).toHaveText(/^0\s*menunggu$/);
    await expect(page.getByTestId("tunda-status")).toHaveCount(0);
    await expect(page.getByTestId("tunda-dropped")).toContainText("Rice cooker");
    await expect(page.getByTestId("tunda-dropped")).toContainText("harganya tidak dihitung sebagai tabungan");
  });

  test("a wish saves with no link at all", async ({ page }) => {
    await enterDemo(page);
    await page.goto("/app/tunda");

    await page.getByLabel("Nama barang").fill("Sepatu sekolah");
    await page.getByLabel("Harga (Rp)").fill("300000");
    await expect(page.getByLabel(/Tautan toko/)).toHaveValue("");
    await page.getByRole("button", { name: "Tambah", exact: true }).click();

    await expect(page.getByTestId("tunda-link-error")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 3, name: "Sepatu sekolah" })).toBeVisible();
    await expect(page.getByTestId("tunda-status")).toHaveText("Masa tunggu");
    await expect(page.getByTestId("tunda-stat-waiting")).toHaveText(/^1\s*menunggu$/);

    await page.getByRole("button", { name: "Lihat detail Sepatu sekolah" }).click();
    await expect(page.getByTestId("tunda-detail-nolink")).toHaveText("Tidak ada tautan.");
    await expect(page.getByTestId("tunda-detail-link")).toHaveCount(0);
  });

  test("an invalid link shows an inline error and keeps the typed input", async ({ page }) => {
    await enterDemo(page);
    await page.goto("/app/tunda");

    await page.getByLabel("Nama barang").fill("Kipas angin");
    await page.getByLabel("Harga (Rp)").fill("200000");
    await page.getByLabel(/Tautan toko/).fill("ftp://example.com/kipas");
    await page.getByRole("button", { name: "Tambah", exact: true }).click();

    await expect(page.getByTestId("tunda-link-error")).toContainText("Hanya tautan http:// atau https://");
    await expect(page.getByLabel("Nama barang")).toHaveValue("Kipas angin");
    await expect(page.getByLabel("Harga (Rp)")).toHaveValue("200000");
    await expect(page.getByLabel(/Tautan toko/)).toHaveValue("ftp://example.com/kipas");
    await expect(page.getByTestId("tunda-stat-waiting")).toHaveText(/^0\s*menunggu$/);
  });
});

test.describe("Barangku and Jual & Berbagi", () => {
  test("demo items are labelled Contoh; a simulated listing shows its price as not money received", async ({ page }) => {
    test.setTimeout(120_000);
    await enterDemo(page);
    await page.goto("/app/barangku");

    await expect(page.getByTestId("simulation-notice")).toContainText("Simulasi di perangkat ini");
    await expect(page.getByText("Kereta bayi")).toBeVisible();
    await expect(page.getByText("Sepeda anak")).toBeVisible();
    await expect(page.getByText("Penanak nasi")).toBeVisible();
    await expect(page.getByTestId("sample-badge")).toHaveCount(3);
    await expect(page.getByTestId("sample-badge").first()).toHaveText("Contoh");

    // Offer the first sample item: item preselected, Dijual by default, then a typed asking price.
    await page.getByRole("link", { name: "Tawarkan Kereta bayi" }).click();
    await expect(page).toHaveURL(/\/app\/jual\?item=/);
    await expect(page.getByTestId("simulation-notice")).toBeVisible();
    await expect(page.getByRole("radio", { name: /Kereta bayi/ })).toBeChecked();
    await page.getByRole("button", { name: "Lanjut" }).click();

    await expect(page.getByRole("radio", { name: "Dijual" })).toBeChecked();
    await page.getByLabel(/Harga tawaran \(Rp\)/).fill("250000");
    await expect(page.getByText("bukan uang yang kamu terima")).toBeVisible();
    await page.getByRole("button", { name: "Lanjut" }).click();

    // Condition and photo are optional.
    await page.getByRole("button", { name: "Lanjut" }).click();

    // Preview shows the same fields and the price note.
    await expect(page.getByRole("heading", { name: "Pratinjau tawaran" })).toBeVisible();
    const preview = page.getByTestId("listing-card");
    await expect(preview).toContainText("Kereta bayi");
    await expect(preview).toContainText(/Rp\s*250\.000/);
    await expect(preview).toContainText("bukan uang yang diterima");

    await page.getByRole("button", { name: "Terbitkan" }).click();
    await expect(page.getByTestId("jual-published")).toContainText("simulasi");

    // The published listing keeps the labelled price and the simulated status.
    const published = page.getByTestId("listing-card");
    await expect(published).toHaveCount(1);
    await expect(published).toContainText("Terbit (simulasi)");
    await expect(published).toContainText(/Rp\s*250\.000/);
    await expect(published).toContainText("bukan uang yang diterima");

    // Barangku now shows the item as offered, with no second "Tawarkan" for it.
    await page.goto("/app/barangku");
    await expect(page.getByRole("link", { name: "Tawarkan Kereta bayi" })).toHaveCount(0);
    await expect(page.getByText("Terbit (simulasi)")).toBeVisible();
  });
});
