import { expect, test } from "@playwright/test"

test("the store links its favicon, touch icon and manifest", async ({
  page,
  request,
}) => {
  await page.goto("/es")

  const hrefs: string[] = []
  for (const selector of [
    'link[rel="icon"][href^="/favicon.ico"]',
    'link[rel="apple-touch-icon"]',
    'link[rel="manifest"]',
  ]) {
    const link = page.locator(selector)
    await expect(link).toHaveCount(1)
    hrefs.push((await link.getAttribute("href")) ?? "")
  }

  for (const href of hrefs) {
    expect((await request.get(href)).ok(), href).toBe(true)
  }

  const manifest = await (await request.get(hrefs[2])).json()
  expect(manifest.name).toBe("cintero3d")
  expect(manifest.icons.length).toBeGreaterThan(0)
  for (const { src } of manifest.icons as { src: string }[]) {
    expect((await request.get(src)).ok(), src).toBe(true)
  }
})
