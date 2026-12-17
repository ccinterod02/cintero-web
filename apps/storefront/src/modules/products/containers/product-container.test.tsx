import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { ProductContainer } from "./product-container"

vi.mock("next-intl/server", () => ({
  getLocale: async () => "es",
  getTranslations:
    async () => (key: string, values?: Record<string, unknown>) =>
      values ? `${key}:${Object.values(values).join(",")}` : key,
}))

vi.mock("next-intl", () => ({
  useLocale: () => "es",
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${Object.values(values).join(",")}` : key,
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock("@lib/data/cart", () => ({ addToCart: vi.fn() }))

const baseProduct = {
  id: "prod_1",
  title: "Dragón",
  handle: "dragon",
  description: "Un dragón.",
  options: [],
  variants: [],
  images: [{ id: "i1", url: "http://localhost:9000/a.png" }],
}

async function render(product: object) {
  return renderToStaticMarkup(
    await ProductContainer({ product: product as never, countryCode: "es" }),
  )
}

describe("ProductContainer", () => {
  it("links the first category in the breadcrumb and names the product", async () => {
    const html = await render({
      ...baseProduct,
      categories: [{ name: "Figuras", handle: "figuras" }],
    })

    expect(html).toContain('href="/es/categories/figuras"')
    expect(html).toContain('aria-current="page"')
    expect(html).toContain("<h1")
  })

  it("keeps the breadcrumb to the product when it has no category", async () => {
    const html = await render(baseProduct)

    expect(html).not.toContain("/categories/")
  })

  it("lists details only for the data the product has", async () => {
    const html = await render({ ...baseProduct, material: "PLA" })

    expect(html).toContain("detailMaterial")
    expect(html).not.toContain("detailWeight")
  })

  it("omits the details section when the product has no details", async () => {
    const html = await render(baseProduct)

    expect(html).not.toContain("details</h2>")
  })

  it("shows a thumbnail label per image only with several images", async () => {
    const one = await render(baseProduct)
    const two = await render({
      ...baseProduct,
      images: [
        { id: "i1", url: "http://localhost:9000/a.png" },
        { id: "i2", url: "http://localhost:9000/b.png" },
      ],
    })

    expect(one).not.toContain("galleryThumbnail")
    expect(two).toContain("galleryThumbnail:2")
  })

  it("renders the related slot it is given", async () => {
    const html = renderToStaticMarkup(
      await ProductContainer({
        product: baseProduct as never,
        countryCode: "es",
        related: <p>relacionados</p>,
      }),
    )

    expect(html).toContain("relacionados")
  })
})
