import { expect as baseExpect, test, type Page } from "@playwright/test";

// spec buku-resep task 7 (R3-R6). Demo journey, Demo_Slot only:
// Beranda -> Buka Dapur -> Resep grid -> Telur Balado -> Cara masak -> Mode masak next/prev
// -> Tambah ke jadwal (Selasa, Pagi) -> Jadwal shows the draft -> Simpan jadwal -> Daftar changes.
// Works on the static demo build: filling one empty slot of the demo week is in the bundle.

const STEP_TIMEOUT = 10_000;
const expect = baseExpect.configure({ timeout: STEP_TIMEOUT });

test.use({ actionTimeout: STEP_TIMEOUT, navigationTimeout: STEP_TIMEOUT });

const money = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();

/** Text of an element once it shows a rupiah amount different from `before` (any amount when null). */
async function settledMoneyText(page: Page, testId: string, before: string | null): Promise<string> {
  const read = async () => money(await page.getByTestId(testId).textContent());
  await expect
    .poll(async () => {
      const text = await read();
      return text.includes("Rp") && text !== before;
    })
    .toBe(true);
  return read();
}

test("demo family: recipe book, cooking mode, add to schedule as a draft, save, Daftar follows", async ({ page }) => {
  test.setTimeout(120_000);

  await page.goto("/");
  await expect(page.getByTestId("hero")).toBeVisible();
  await page.getByRole("button", { name: "Try the demo family" }).click();
  await expect(page).toHaveURL(/\/app\/?$/);
  await expect(page.getByTestId("demo-badge")).toContainText("Contoh fiktif");

  // Baseline needs-list total of the saved demo schedule.
  await page.goto("/app/daftar");
  const daftarBefore = await settledMoneyText(page, "daftar-total", null);

  // Beranda (money first, money-first R2): the check-up row "Buka Dapur" opens the Resep tab.
  await page.goto("/app");
  await page.getByRole("link", { name: "Buka Dapur" }).click();
  await expect(page).toHaveURL(/\/app\/dapur$/);
  await expect(page.getByRole("heading", { name: "Masak apa hari ini?" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Resep" })).toHaveAttribute("aria-selected", "true");

  // Grid: every recipe is a card; a priced card shows rupiah, an unpriced one the honest state.
  const grid = page.getByTestId("resep-grid");
  await expect(grid.getByRole("link")).toHaveCount(8);
  await expect(page.getByTestId("resep-card-telur_balado")).toContainText(/Rp/);
  await expect(page.getByTestId("resep-card-tumis_kangkung")).toContainText("Estimasi belum lengkap");
  await expect(page.getByTestId("resep-missing")).toContainText("kecap manis");

  // Telur Balado detail.
  await page.getByTestId("resep-card-telur_balado").click();
  await expect(page).toHaveURL(/\/app\/hidangan\/telur_balado$/);
  await expect(page.getByRole("heading", { level: 1, name: "Telur Balado" })).toBeVisible();
  await expect(page.getByTestId("detail-total")).toContainText(/Rp/);
  await expect(page.getByTestId("ingredient-lines").getByRole("listitem").first()).toBeVisible();

  // Cara masak tab: four numbered steps.
  await page.getByRole("tab", { name: "Cara masak" }).click();
  await expect(page).toHaveURL(/view=cara/);
  await expect(page.getByTestId("resep-steps").getByRole("listitem")).toHaveCount(4);
  await expect(page.getByTestId("resep-steps")).toContainText("Rebus telur");

  // Mode masak: next, next, previous, then close back to the detail.
  await page.getByRole("link", { name: "Mulai masak" }).click();
  await expect(page).toHaveURL(/\/app\/hidangan\/telur_balado\/masak/);
  await expect(page.getByTestId("masak-step-label")).toHaveText("Langkah 1 dari 4");
  await expect(page.getByRole("button", { name: "Sebelumnya" })).toBeDisabled();
  await page.getByRole("button", { name: /^Langkah berikutnya/ }).click();
  await expect(page.getByTestId("masak-step-title")).toHaveText("Haluskan bumbu");
  await page.getByRole("button", { name: /^Langkah berikutnya/ }).click();
  await expect(page.getByTestId("masak-step-label")).toHaveText("Langkah 3 dari 4");
  await page.getByRole("button", { name: "Sebelumnya" }).click();
  await expect(page.getByTestId("masak-step-label")).toHaveText("Langkah 2 dari 4");
  await page.getByRole("link", { name: "Tutup mode masak" }).click();
  await expect(page).toHaveURL(/\/app\/hidangan\/telur_balado\?view=cara$/);

  // Tambah ke jadwal: Selasa 3 November, Pagi is empty in the demo week.
  await page.getByRole("button", { name: "Tambah ke jadwal" }).click();
  const sheet = page.getByRole("dialog", { name: "Tambah ke jadwal" });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("2\u20138 November 2026 (contoh)");
  await sheet.getByRole("button", { name: "Selasa 3 November 2026" }).click();
  const pagi = sheet.getByTestId("tambah-meal-pagi");
  await expect(pagi).toContainText("Masih kosong · diisi Telur Balado");
  await pagi.getByRole("radio").check();
  await expect(sheet.getByTestId("tambah-meal-siang")).toContainText("akan diganti");
  await sheet.getByRole("button", { name: "Masukkan ke draf · lihat jadwal" }).click();

  // Jadwal on that day with the draft bar; the saved estimate has not changed yet.
  await expect(page).toHaveURL(/\/app\/dapur\?tab=jadwal&day=2026-11-03$/);
  await expect(page.getByRole("tab", { name: /\b3 November 2026/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("slot-2026-11-03-pagi")).toContainText("Telur Balado");
  const draft = page.getByTestId("draft-bar");
  await expect(draft).toContainText("Perubahan belum disimpan");
  await expect(draft.getByTestId("draft-impact")).toBeVisible();
  const planBefore = await settledMoneyText(page, "num-plan", null);

  // Simpan jadwal: the draft bar goes away and the saved estimate follows.
  await draft.getByRole("button", { name: "Simpan jadwal" }).click();
  await expect(page.getByTestId("draft-bar")).toHaveCount(0);
  await settledMoneyText(page, "num-plan", planBefore);

  // Daftar is built from the newly saved schedule.
  await page.goto("/app/daftar");
  await settledMoneyText(page, "daftar-total", daftarBefore);
  await expect(page.getByTestId("demo-badge")).toContainText("Contoh fiktif");
});
