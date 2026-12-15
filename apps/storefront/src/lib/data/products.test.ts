import { beforeEach, describe, expect, it, vi } from "vitest"
import { listProductsWithSort } from "./products"

const fetch = vi.hoisted(() => vi.fn())

vi.mock("@lib/config", () => ({ sdk: { client: { fetch } } }))
vi.mock("./cookies", () => ({
  getAuthHeaders: async () => ({}),
  getCacheOptions: async () => ({}),
}))
vi.mock("./regions", () => ({
  getRegion: async () => ({ id: "reg_1" }),
  retrieveRegion: async () => ({ id: "reg_1" }),
}))

function buildCatalog(total: number) {
  return Array.from({ length: total }, (_, index) => ({
    id: `p${index}`,
    title: `Product ${index}`,
    created_at: new Date(2026, 0, 1 + index).toISOString(),
    variants: [{ calculated_price: { calculated_amount: 1000 - index } }],
  }))
}

function serve(catalog: ReturnType<typeof buildCatalog>) {
  fetch.mockImplementation(
    async (_path: string, { query }: { query: Record<string, number> }) => ({
      products: catalog.slice(query.offset, query.offset + query.limit),
      count: catalog.length,
    }),
  )
}

describe("listProductsWithSort", () => {
  beforeEach(() => {
    fetch.mockReset()
  })

  it("sorts every product of a catalog larger than one batch and reports the real total", async () => {
    serve(buildCatalog(250))

    const { response, nextPage } = await listProductsWithSort({
      page: 1,
      sortBy: "price_asc",
      countryCode: "es",
      queryParams: { limit: 12 },
    })

    expect(response.count).toBe(250)
    expect(response.products).toHaveLength(12)
    expect(response.products[0].id).toBe("p249")
    expect(nextPage).toBe(12)
  })

  it("puts the newest product of the whole catalog first", async () => {
    serve(buildCatalog(250))

    const { response } = await listProductsWithSort({
      page: 1,
      sortBy: "created_at",
      countryCode: "es",
      queryParams: { limit: 12 },
    })

    expect(response.products[0].id).toBe("p249")
  })

  it("paginates a small catalog with a single request", async () => {
    serve(buildCatalog(20))

    const { response, nextPage } = await listProductsWithSort({
      page: 2,
      sortBy: "price_desc",
      countryCode: "es",
      queryParams: { limit: 12 },
    })

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(response.count).toBe(20)
    expect(response.products).toHaveLength(8)
    expect(nextPage).toBeNull()
  })
})
