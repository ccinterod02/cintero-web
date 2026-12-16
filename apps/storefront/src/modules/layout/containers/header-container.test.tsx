import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { HeaderContainer } from "./header-container"

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string, values?: { count: number }) =>
    values ? `${key}:${values.count}` : key,
}))

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { count: number }) =>
    values ? `${key}:${values.count}` : key,
}))

vi.mock("@lib/data/categories", () => ({
  listCategories: async () => [{ name: "Figuras", handle: "figuras" }],
}))

vi.mock("@lib/data/cart", () => ({
  retrieveCart: async () => ({ items: [{ quantity: 2 }, { quantity: 1 }] }),
}))

describe("HeaderContainer", () => {
  it("passes localized links and the cart count to the header", async () => {
    const html = renderToStaticMarkup(
      await HeaderContainer({ countryCode: "es" }),
    )

    expect(html).toContain('href="/es/categories/figuras"')
    expect(html).not.toContain('href="/es/store"')
    expect(html).toContain('href="/es/cart"')
    expect(html).toContain('aria-label="cart:3"')
  })
})
