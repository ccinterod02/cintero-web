import { describe, expect, it, vi } from "vitest"
import { generateMetadata } from "./page"

const getCategoryByHandle = vi.hoisted(() =>
  vi.fn(async () => ({ name: "Figuras", description: "Figuras impresas" })),
)

vi.mock("@lib/data/categories", () => ({
  getCategoryByHandle,
}))

vi.mock("@lib/util/site", () => ({
  getSiteOrigin: async () => "https://3d.cintero.dev",
}))

vi.mock("next-intl/server", () => ({
  getTranslations:
    async () => (key: string, values?: Record<string, string>) =>
      values ? `${key}:${values.name}` : key,
}))

vi.mock("@modules/store/containers/catalog-container", () => ({
  CatalogContainer: () => null,
}))

describe("category page metadata", () => {
  it("uses the category page itself as the canonical URL", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({
        category: ["figuras", "dragones"],
        countryCode: "es",
      }),
      searchParams: Promise.resolve({}),
    })

    expect(metadata.alternates?.canonical).toBe(
      "https://3d.cintero.dev/es/categories/figuras/dragones",
    )
    expect(metadata.title).toBe("categoryMetaTitle:Figuras")
    expect(metadata.description).toBe("Figuras impresas")
  })

  it("describes a category that has no description of its own", async () => {
    getCategoryByHandle.mockResolvedValueOnce({
      name: "Figuras",
      description: "",
    })

    const metadata = await generateMetadata({
      params: Promise.resolve({ category: ["figuras"], countryCode: "es" }),
      searchParams: Promise.resolve({}),
    })

    expect(metadata.description).toBe("categoryMetaDescription:Figuras")
  })
})
