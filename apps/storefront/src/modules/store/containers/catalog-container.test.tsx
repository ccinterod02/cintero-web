import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { CatalogContainer } from "./catalog-container"

const listProductsWithSort = vi.hoisted(() => vi.fn())

vi.mock("next-intl/server", () => ({
  getLocale: async () => "es",
  getTranslations:
    async () => (key: string, values?: Record<string, unknown>) =>
      values ? `${key}:${Object.values(values).join(",")}` : key,
}))

vi.mock("@lib/data/products", () => ({ listProductsWithSort }))

function respondWith(count: number) {
  listProductsWithSort.mockResolvedValue({
    response: {
      count,
      products: [{ id: "p1", title: "Dragón", handle: "dragon", variants: [] }],
    },
  })
}

describe("CatalogContainer", () => {
  it("renders the store page with the total count and the product links", async () => {
    respondWith(1)
    const html = renderToStaticMarkup(
      await CatalogContainer({
        countryCode: "es",
        sortBy: "created_at",
        page: 1,
      }),
    )

    expect(html).toContain("pieceCount:1")
    expect(html).toContain('href="/es/products/dragon"')
    expect(html).not.toContain("loadMore")
    expect(html).not.toContain("<h1")
    expect(html).not.toContain("categoriesLabel")
  })

  it("filters a category page by the category and keeps its sort links under its path", async () => {
    respondWith(1)
    const html = renderToStaticMarkup(
      await CatalogContainer({
        countryCode: "es",
        sortBy: "price_asc",
        page: 1,
        category: { id: "cat_1", name: "Macetas", handle: "macetas" },
      }),
    )

    expect(html).toContain('href="/es/categories/macetas?sortBy=price_desc"')
    expect(listProductsWithSort).toHaveBeenLastCalledWith(
      expect.objectContaining({
        sortBy: "price_asc",
        queryParams: expect.objectContaining({ category_id: ["cat_1"] }),
      }),
    )
  })

  it("links to the next page when more products remain", async () => {
    respondWith(30)
    const html = renderToStaticMarkup(
      await CatalogContainer({
        countryCode: "es",
        sortBy: "created_at",
        page: 1,
      }),
    )

    expect(html).toContain('href="/es/store?sortBy=created_at&amp;page=2"')
  })

  it("asks for the newest products first on the news sort", async () => {
    respondWith(1)
    await CatalogContainer({
      countryCode: "es",
      sortBy: "created_at",
      page: 1,
    })

    expect(listProductsWithSort).toHaveBeenLastCalledWith(
      expect.objectContaining({
        queryParams: expect.objectContaining({ order: "-created_at" }),
      }),
    )
  })
})
