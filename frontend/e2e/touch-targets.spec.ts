import { expect, test, type Page } from "@playwright/test";

// Touch-target check at 390x844. Spec: bento-ui, Requirement 4.11 (every interactive element is at
// least 44px by 44px). Uses the same demo-profile setup as smoke.spec.ts on the static demo build.

const MIN = 44;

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

async function expectTargets(page: Page, screen: string) {
  await page.waitForLoadState("networkidle");
  expect(await undersized(page), `undersized touch targets on ${screen}`).toEqual([]);
}

test("buttons, links and tabs are at least 44x44 on every screen", async ({ page }) => {
  await page.goto("/");
  await expectTargets(page, "Landing");

  await page.getByRole("link", { name: "Open the app" }).first().click();
  await page.getByRole("button", { name: "Pakai keluarga demo" }).click();
  await page.getByRole("button", { name: "Selesai" }).click();

  await expect(page.getByRole("heading", { name: "Bulan ini" }).first()).toBeVisible();
  await expectTargets(page, "Bulan ini");

  await page.locator('a[href="/app/rencana"]').first().click();
  await expect(page.getByRole("button", { name: "Terima perubahan" }).first()).toBeVisible();
  await expectTargets(page, "Rencana");

  // Rencana has no direct link to Minggu; go back to Bulan ini first, as smoke.spec.ts does.
  await page.goBack();
  await page.locator('a[href="/app/minggu"]').first().click();
  await expect(page.getByRole("button", { name: "Belanja" }).or(page.getByRole("tab", { name: "Belanja" })).first()).toBeVisible();
  await expectTargets(page, "Minggu (Menu)");
  await page.getByRole("button", { name: "Belanja" }).or(page.getByRole("tab", { name: "Belanja" })).first().click();
  await expectTargets(page, "Minggu (Belanja)");

  for (const [path, name] of [
    ["/app/pasar", "Pasar"],
    ["/app/dompet", "Dompet"],
    ["/app/tunda", "Tunda"],
  ] as const) {
    await page.locator(`a[href="${path}"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expectTargets(page, name);
  }
});
