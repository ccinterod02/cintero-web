import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { RelatedProductsContainer } from "./related-products-container"

const listProducts = vi.hoisted(() => vi.fn())
const getRegion = vi.hoisted(() => vi.fn())

vi.mock("next-intl/server", () => ({
  getLocale: async () => "es",
  getTranslations: async () => (key: string) => key,
}))

vi.mock("@lib/data/products", () => ({ listProducts }))
vi.mock("@lib/data/regions", () => ({ getRegion }))

const related = (id: string) => ({
  id,
  title: `Pieza ${id}`,
  handle: id,
  variants: [],
})

const product = {
  id: "p0",
  collection_id: "col_1",
  tags: [{ id: "tag_1" }, { id: "tag_2" }],
} as never

describe("RelatedProductsContainer", () => {
  beforeEach(() => {
    listProducts.mockReset()
    getRegion.mockReset()
    getRegion.mockResolvedValue({ id: "reg_1" })
  })

  it("queries by the collection and tags of the product", async () => {
    listProducts.mockResolvedValue({ response: { products: [] } })

    await RelatedProductsContainer({ product, countryCode: "es" })

    expect(listProducts).toHaveBeenCalledWith(
      expect.objectContaining({
        countryCode: "es",
        queryParams: expect.objectContaining({
          region_id: "reg_1",
          collection_id: ["col_1"],
          tag_id: ["tag_1", "tag_2"],
          is_giftcard: false,
        }),
      }),
    )
  })

  it("lists related products without the current one, at most four", async () => {
    listProducts.mockResolvedValue({
      response: { products: ["p0", "p1", "p2", "p3", "p4", "p5"].map(related) },
    })

    const html = renderToStaticMarkup(
      await RelatedProductsContainer({ product, countryCode: "es" }),
    )

    expect(html).toContain("relatedTitleStart")
    expect(html).toContain('href="/es/products/p1"')
    expect(html).toContain('href="/es/products/p4"')
    expect(html).not.toContain('href="/es/products/p0"')
    expect(html).not.toContain('href="/es/products/p5"')
  })

  it("renders nothing when there are no related products", async () => {
    listProducts.mockResolvedValue({ response: { products: [related("p0")] } })

    expect(
      await RelatedProductsContainer({ product, countryCode: "es" }),
    ).toBeNull()
  })

  it("renders nothing when the region is unknown", async () => {
    getRegion.mockResolvedValue(null)

    expect(
      await RelatedProductsContainer({ product, countryCode: "xx" }),
    ).toBeNull()
    expect(listProducts).not.toHaveBeenCalled()
  })
})
