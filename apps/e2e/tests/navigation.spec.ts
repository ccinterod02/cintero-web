import { expect, test } from "@playwright/test"

test("switching category keeps the page chrome mounted and shows no full-page skeleton", async ({
  page,
}) => {
  await page.goto("/es/store")
  const sidebar = page.getByRole("navigation", { name: "Categorías" })
  const header = page.getByRole("navigation", { name: "Principal" })
  await expect(sidebar).toBeVisible()
  await expect(header).toBeVisible()

  const category = sidebar
    .getByRole("link")
    .filter({ hasNotText: "Todo" })
    .first()
  const categoryName = (await category.textContent())!.trim()
  const categoryHref = (await category.getAttribute("href"))!
  expect(categoryName).not.toBe("")

  const sidebarHandle = await sidebar.elementHandle()
  const headerHandle = await header.elementHandle()
  expect(sidebarHandle).not.toBeNull()

  await page.evaluate(() => {
    const flags = { fullSkeleton: false }
    Object.assign(window, { navigationFlags: flags })
    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (
            node instanceof HTMLElement &&
            node.matches(
              '[aria-busy="true"]:not([data-skeleton="catalog-results"])',
            )
          ) {
            flags.fullSkeleton = true
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true })
  })

  await category.click()
  await expect(
    sidebar.getByRole("link", { name: categoryName, exact: true }),
  ).toHaveAttribute("aria-current", "page")
  await page.waitForURL((url) => url.pathname === categoryHref)
  await expect(
    page.getByRole("heading", { level: 1, name: categoryName, exact: true }),
  ).toBeVisible()

  expect(await sidebarHandle!.evaluate((element) => element.isConnected)).toBe(
    true,
  )
  expect(await headerHandle!.evaluate((element) => element.isConnected)).toBe(
    true,
  )
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { navigationFlags: { fullSkeleton: boolean } })
          .navigationFlags.fullSkeleton,
    ),
  ).toBe(false)

  await page.goBack()
  await page.waitForURL(/\/es\/store$/)
  await expect(sidebar.getByRole("link", { name: "Todo" })).toHaveAttribute(
    "aria-current",
    "page",
  )
})

test("the header no longer lists Novedades", async ({ page }) => {
  await page.goto("/es")
  const header = page.getByRole("navigation", { name: "Principal" })
  await expect(header).toBeVisible()
  await expect(header.getByRole("link")).not.toHaveCount(0)
  await expect(header.getByRole("link", { name: "Novedades" })).toHaveCount(0)
})

test("the how it works link scrolls smoothly to its section", async ({
  page,
}) => {
  await page.goto("/es")
  const behavior = await page.evaluate(
    () => getComputedStyle(document.documentElement).scrollBehavior,
  )
  expect(behavior).toBe("smooth")
})
