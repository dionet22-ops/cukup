import { expect as baseExpect, test, type Page } from "@playwright/test";

// superapp-v1 task 9.1 (Requirements 20.2, 20.4).
// Demo journey, Demo_Slot only: landing -> "Try the demo family" -> Beranda -> Buka Dapur (Resep) -> Jadwal
// -> Daftar (needs list of the saved demo schedule) -> Rencana swap accept and undo.
// Needs the frontend (and the backend it proxies to) started by hand; see playwright.config.ts.

const STEP_TIMEOUT = 10_000;
const expect = baseExpect.configure({ timeout: STEP_TIMEOUT });

test.use({ actionTimeout: STEP_TIMEOUT, navigationTimeout: STEP_TIMEOUT });

const PERSONAL_KEY = /^cukup\.(profile|swaps|wishlist|overrides)\./;

/** Every personal (non-demo) storage entry, as key -> raw value. */
async function personalStorage(
  page: Page,
  keySource: string = PERSONAL_KEY.source,
): Promise<Record<string, string | null>> {
  return page.evaluate((source) => {
    const re = new RegExp(source);
    const out: Record<string, string | null> = {};
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && re.test(key)) out[key] = window.localStorage.getItem(key);
    }
    return out;
  }, keySource);
}

// Every personal (non-demo) household key, including the Dapur and Barangku stores.
const PERSONAL_DATA_KEY =
  /^cukup\.(?!demo\.)(profile|swaps|wishlist|overrides|schedule|kitchen|purchases|owned|needs|barangku|listings)/;

const money = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();

test("demo family: Beranda, Dapur, Daftar and the Rencana swap with undo", async ({ page }) => {
  test.setTimeout(120_000);

  // Landing and the personal storage baseline (nothing personal may be created or changed).
  await page.goto("/");
  await expect(page.getByTestId("hero")).toBeVisible();
  const personalBefore = await personalStorage(page);

  // Try the demo family -> Demo_Slot, Beranda with the demo badge.
  await page.getByRole("button", { name: "Try the demo family" }).click();
  await expect(page).toHaveURL(/\/app\/?$/);
  await expect(page.getByTestId("demo-badge")).toContainText("Contoh fiktif");
  await expect(page.getByTestId("beranda")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: /^Selamat/ }).first()).toBeVisible();

  // money-first R2: Beranda leads with money. Tagline, money hero, then the check-up rows.
  await expect(page.getByText("Cukup-in uang keluarga bulan ini.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sisa uang bulan ini" })).toBeVisible();
  await expect(page.getByTestId("money-hero-figure")).toContainText(/Rp/);
  await expect(page.getByRole("heading", { name: "Cek kesehatan uang" })).toBeVisible();
  await expect(page.getByTestId("cek-fact-envelope")).toContainText(/Rp/);
  await expect(page.getByTestId("cek-fact-tagihan")).toContainText("Segera");
  await expect(page.getByRole("heading", { name: "Hemat dari dapur" })).toBeVisible();

  // Menu hari ini on the fixed demo day (inside "Hemat dari dapur").
  await expect(page.getByRole("heading", { name: "Menu hari ini" })).toBeVisible();
  await expect(page.getByTestId("demo-day-label")).toContainText("2 November 2026");

  // Check-up row "Jadwal masak" -> Dapur opens on Resep (buku-resep R3.3); the schedule is the Jadwal tab.
  await page.getByRole("link", { name: "Buka Dapur" }).click();
  await expect(page).toHaveURL(/\/app\/dapur$/);
  await expect(page.getByRole("heading", { name: "Masak apa hari ini?" })).toBeVisible();
  await page.getByRole("tab", { name: "Jadwal" }).click();
  await expect(page).toHaveURL(/\/app\/dapur\?tab=jadwal$/);
  await expect(page.getByRole("heading", { name: "Tiga angka dapur" })).toBeVisible();
  await expect(page.getByTestId("num-plan")).toContainText("Estimasi jadwal tersimpan");
  await expect(page.getByTestId("num-plan")).toContainText(/Rp/);
  await expect(page.getByTestId("dapur-demo-day")).toContainText("2 November 2026");

  // Slot cards of the demo day, one family portion each.
  const slots = page.locator('[data-testid^="slot-2026-11-02-"]');
  await expect(slots).toHaveCount(3);
  const filled = page.getByTestId("slot-family");
  await expect(filled).toHaveCount(2);
  await expect(filled.first()).toContainText(/1× porsi keluarga/);
  await expect(filled.last()).toContainText(/1× porsi keluarga/);

  // Daftar: the needs list of the saved demo schedule.
  await page.goto("/app/daftar");
  await expect(page.getByRole("heading", { level: 1, name: "Daftar kebutuhan" })).toBeVisible();
  await expect(page.getByTestId("daftar-manual")).toBeVisible();
  await expect(page.getByTestId("daftar-total")).toContainText(/Rp/);
  await expect(page.locator('[data-testid^="daftar-line-"]').first()).toBeVisible();

  // Rencana (still reachable): preview, accept, then undo returns to the baseline total.
  await page.goto("/app/rencana");
  await expect(page.getByTestId("rencana-total")).toBeVisible();
  await expect(page.getByTestId("preview-label")).toBeVisible();
  const baselinePlanTotal = money(await page.getByTestId("rencana-total").textContent());
  expect(baselinePlanTotal).toMatch(/Rp/);

  await page.getByRole("button", { name: "Terima perubahan" }).click();
  await expect(page.getByRole("button", { name: "Batalkan" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Perubahan diterapkan" })).toBeVisible();

  await page.getByRole("button", { name: "Batalkan" }).click();
  await expect(page.getByRole("button", { name: "Terima perubahan" })).toBeVisible();
  await expect(page.getByTestId("rencana-total")).toHaveText(baselinePlanTotal);

  // Still the Demo_Slot, and no personal key was created or changed.
  await expect(page.getByTestId("demo-badge")).toContainText("Contoh fiktif");
  expect(await personalStorage(page)).toEqual(personalBefore);
});

/**
 * Text of an element once it shows a rupiah amount different from `before` (or any amount when
 * `before` is null). A loading skeleton has no "Rp", so it never counts as the new value.
 */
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

// One "Ganti menu" change of the demo Saved_Schedule. The offline demo bundle holds every
// single-slot change (draft impact with `compare_to`, the new saved cost and its `/schedule/needs`),
// so this flow works on the static demo build too. Two or more unsaved changes are not bundled.
test("demo family: edit the Dapur schedule as a draft, save it, Daftar follows", async ({ page }) => {
  test.setTimeout(120_000);

  await page.goto("/");
  await expect(page.getByTestId("hero")).toBeVisible();
  const personalBefore = await personalStorage(page, PERSONAL_DATA_KEY.source);

  await page.getByRole("button", { name: "Try the demo family" }).click();
  await expect(page).toHaveURL(/\/app\/?$/);
  await expect(page.getByTestId("demo-badge")).toContainText("Contoh fiktif");

  // Baseline needs-list total of the saved demo schedule.
  await page.goto("/app/daftar");
  const daftarBefore = await settledMoneyText(page, "daftar-total", null);

  // Dapur: baseline saved estimate.
  await page.goto("/app");
  await page.getByRole("link", { name: "Buka Dapur" }).click();
  await expect(page).toHaveURL(/\/app\/dapur$/);
  await page.getByRole("tab", { name: "Jadwal" }).click();
  await expect(page).toHaveURL(/\/app\/dapur\?tab=jadwal$/);
  const planBefore = await settledMoneyText(page, "num-plan", null);

  // Pick another day in the week calendar: Tuesday 3 November 2026.
  const pickTuesday = async () => {
    const tuesday = page.getByRole("tab", { name: /\b3 November 2026/ });
    await tuesday.click();
    await expect(tuesday).toHaveAttribute("aria-selected", "true");
  };
  await pickTuesday();
  const slot = page.getByTestId("slot-2026-11-03-siang");
  await expect(slot.getByTestId("slot-family")).toContainText("1× porsi keluarga");

  // "Lihat resep" opens the dish detail with its ingredient list.
  await slot.getByRole("link", { name: /^Lihat resep/ }).click();
  await expect(page).toHaveURL(/\/app\/hidangan\/[^?]+\?portions=1&slot=2026-11-03:siang/);
  await expect(page.getByTestId("ingredient-lines")).toBeVisible();
  await expect(page.getByTestId("ingredient-lines").getByRole("listitem").first()).toBeVisible();
  await expect(page.getByTestId("detail-total")).toContainText(/Rp|Estimasi belum lengkap/);
  await page.goBack();
  await expect(page).toHaveURL(/\/app\/dapur\?tab=jadwal$/);
  await pickTuesday();

  // "Ganti menu" picks another dish: the change is a draft, the saved estimate stays the same.
  const dishBefore = await slot.locator("p.text-base").first().innerText();
  await slot.getByRole("button", { name: /^Ganti menu/ }).click();
  const picker = page.getByTestId("dish-picker");
  await expect(picker).toBeVisible();
  const choice = picker.locator('[data-testid^="pick-"]:not([aria-current="true"])').first();
  const dishAfter = (await choice.innerText()).trim();
  expect(dishAfter).not.toBe(dishBefore);
  await choice.click();
  await expect(picker).toHaveCount(0);

  await expect(slot).toContainText(dishAfter);
  const draft = page.getByTestId("draft-bar");
  await expect(draft).toContainText("Perubahan belum disimpan");
  await expect(draft.getByTestId("draft-impact")).toBeVisible();
  expect(money(await page.getByTestId("num-plan").textContent())).toBe(planBefore);

  // "Simpan jadwal": the draft bar goes away and the saved estimate follows the new schedule.
  await draft.getByRole("button", { name: "Simpan jadwal" }).click();
  await expect(page.getByTestId("draft-bar")).toHaveCount(0);
  await settledMoneyText(page, "num-plan", planBefore);
  await expect(slot).toContainText(dishAfter);

  // Daftar is built from the newly saved schedule.
  await page.goto("/app/daftar");
  await settledMoneyText(page, "daftar-total", daftarBefore);
  await expect(page.getByTestId("daftar-manual")).toBeVisible();

  // Still the Demo_Slot, and no personal key was created or changed.
  await expect(page.getByTestId("demo-badge")).toContainText("Contoh fiktif");
  expect(await personalStorage(page, PERSONAL_DATA_KEY.source)).toEqual(personalBefore);
});
