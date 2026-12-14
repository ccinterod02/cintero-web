import { expect, test } from "@playwright/test"

test("the catalog lists products", async ({ page }) => {
  await page.goto("/es/store")
  await expect(
    page.getByRole("heading", { level: 1, name: /Figuras y/ }),
  ).toBeVisible()
  await expect(page.locator("main a[href*='/products/']").first()).toBeVisible()
})
