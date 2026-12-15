import { beforeEach, describe, expect, it, vi } from "vitest"

const { listRegions, productList, categoryList } = vi.hoisted(() => ({
  listRegions: vi.fn(),
  productList: vi.fn(),
  categoryList: vi.fn(),
}))

vi.mock("server-only", () => ({}))
vi.mock("next/headers", () => ({ headers: vi.fn() }))
vi.mock("@lib/data/regions", () => ({ listRegions }))
vi.mock("@lib/config", () => ({
  sdk: {
    store: {
      product: { list: productList },
      category: { list: categoryList },
    },
  },
}))

import sitemap from "./sitemap"

describe("sitemap", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_BASE_URL = "https://3d.cintero.dev"
    listRegions.mockResolvedValue([{ countries: [{ iso_2: "es" }] }])
    productList.mockResolvedValue({
      products: [{ handle: "dragon", updated_at: "2026-01-01T00:00:00Z" }],
      count: 1,
    })
    categoryList.mockResolvedValue({
      product_categories: [{ handle: "figuras" }],
      count: 1,
    })
  })

  it("lists the pages, products and categories of the shop", async () => {
    const urls = (await sitemap()).map((entry) => entry.url)

    expect(urls).toEqual([
      "https://3d.cintero.dev/es",
      "https://3d.cintero.dev/es/store",
      "https://3d.cintero.dev/es/privacy",
      "https://3d.cintero.dev/es/contact",
      "https://3d.cintero.dev/es/products/dragon",
      "https://3d.cintero.dev/es/categories/figuras",
    ])
  })
})
