import { describe, expect, it, vi } from "vitest"
import { generateMetadata } from "./page"

vi.mock("@lib/data/regions", () => ({ getRegion: vi.fn() }))
vi.mock("@lib/util/site", () => ({
  getSiteOrigin: async () => "https://3d.cintero.dev",
}))
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
}))
vi.mock("@modules/store/containers/catalog-container", () => ({
  CatalogContainer: () => null,
}))

const canonical = async (searchParams: { sortBy?: string; page?: string }) => {
  const metadata = await generateMetadata({
    params: Promise.resolve({ countryCode: "es" }),
    searchParams: Promise.resolve(searchParams),
  })
  return metadata.alternates?.canonical
}

describe("store page metadata", () => {
  it("uses the plain catalog as the canonical of the sorted versions", async () => {
    expect(await canonical({})).toBe("https://3d.cintero.dev/es/store")
    expect(await canonical({ sortBy: "price_asc", page: "1" })).toBe(
      "https://3d.cintero.dev/es/store",
    )
  })

  it("keeps the page number, since each page lists other products", async () => {
    expect(await canonical({ sortBy: "price_asc", page: "2" })).toBe(
      "https://3d.cintero.dev/es/store?page=2",
    )
  })
})
