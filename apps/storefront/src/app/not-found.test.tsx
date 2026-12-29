import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
}))

import * as cart from "./[countryCode]/(main)/cart/not-found"
import * as checkout from "./[countryCode]/(checkout)/not-found"
import * as main from "./[countryCode]/(main)/not-found"
import * as root from "./not-found"

describe("not found pages", () => {
  it.each([
    ["root", root, "page.title"],
    ["shop", main, "page.title"],
    ["checkout", checkout, "page.title"],
    ["cart", cart, "cart.title"],
  ])(
    "the %s page has its own title and message",
    async (_name, page, title) => {
      const { type: Container, props } = page.default()

      expect(await page.generateMetadata()).toEqual({ title: "metaTitle" })
      expect(renderToStaticMarkup(await Container(props))).toContain(title)
    },
  )
})
