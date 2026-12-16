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

test("links shared from the store preview the cintero3d brand image", async ({
  page,
  request,
}) => {
  await page.goto("/es")
  const alt = "cintero3d · Objetos impresos en 3D para casas con carácter"

  for (const [image, imageAlt, width, height] of [
    [
      'meta[property="og:image"]',
      'meta[property="og:image:alt"]',
      'meta[property="og:image:width"]',
      'meta[property="og:image:height"]',
    ],
    [
      'meta[name="twitter:image"]',
      'meta[name="twitter:image:alt"]',
      'meta[name="twitter:image:width"]',
      'meta[name="twitter:image:height"]',
    ],
  ]) {
    await expect(page.locator(imageAlt)).toHaveAttribute("content", alt)
    await expect(page.locator(width)).toHaveAttribute("content", "1200")
    await expect(page.locator(height)).toHaveAttribute("content", "630")

    const src = await page.locator(image).getAttribute("content")
    const response = await request.get(src!)
    expect(response.ok(), src!).toBe(true)
    expect(response.headers()["content-type"]).toBe("image/jpeg")
  }
})
