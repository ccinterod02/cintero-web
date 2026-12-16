import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { CatalogShellContainer } from "./catalog-shell-container"

vi.mock("next/navigation", () => ({
  usePathname: () => "/es/categories/macetas",
}))

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
}))

vi.mock("@lib/data/categories", () => ({
  listCategories: async () => [
    { name: "Figuras", handle: "figuras" },
    { name: "Macetas", handle: "macetas" },
  ],
}))

describe("CatalogShellContainer", () => {
  it("links every category under the country, titles the page with the current one and renders its children", async () => {
    const html = renderToStaticMarkup(
      await CatalogShellContainer({
        countryCode: "es",
        children: <p>grid</p>,
      }),
    )

    expect(html).toContain('href="/es/store"')
    expect(html).toContain('href="/es/categories/figuras"')
    expect(html).toContain(">Macetas</h1>")
    expect(html).toContain("<p>grid</p>")
  })
})
