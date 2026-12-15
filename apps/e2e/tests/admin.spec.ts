import { expect, test } from "@playwright/test"

import { backendUrl } from "./admin-api"

test("the admin dashboard renders after login", async ({ page }) => {
  await page.goto(`${backendUrl}/app`)
  await page
    .getByRole("textbox", { name: "Email" })
    .fill(process.env.E2E_ADMIN_EMAIL ?? "")
  await page
    .getByPlaceholder("Password")
    .fill(process.env.E2E_ADMIN_PASSWORD ?? "")
  await page.getByRole("button", { name: "Continue with Email" }).click()

  await expect(page.getByRole("link", { name: "Orders" }).first()).toBeVisible()
  await expect(
    page.getByRole("link", { name: "Products" }).first(),
  ).toBeVisible()
  await expect(page.getByText("An error occurred")).toHaveCount(0)
})
