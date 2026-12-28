import { beforeEach, describe, expect, it, vi } from "vitest"

const { listRegions, listCategories } = vi.hoisted(() => ({
  listRegions: vi.fn(),
  listCategories: vi.fn(),
}))

vi.mock("server-only", () => ({}))
vi.mock("next/headers", () => ({ headers: vi.fn() }))
vi.mock("@lib/data/regions", () => ({ listRegions }))
vi.mock("@lib/data/categories", () => ({ listCategories }))

import { GET } from "./route"

describe("GET /llms.txt", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_BASE_URL = "https://3d.cintero.dev"
    process.env.NEXT_PUBLIC_DEFAULT_REGION = "es"
    listRegions.mockResolvedValue([
      { currency_code: "eur", countries: [{ iso_2: "es" }] },
    ])
    listCategories.mockResolvedValue([{ name: "Figuras", handle: "figuras" }])
  })

  it("names the shop and links the catalog, privacy and contact pages", async () => {
    const body = await (
      await GET(new Request("https://3d.cintero.dev/llms.txt"))
    ).text()

    expect(body).toContain("# cintero3d")
    expect(body).toContain("Sells in: ES. Delivery in person")
    expect(body).toContain("https://3d.cintero.dev/es/categories/figuras")
    expect(body).toContain("https://3d.cintero.dev/es/privacy")
    expect(body).toContain("https://3d.cintero.dev/es/contact")
  })

  it("does not link removed pages", async () => {
    const body = await (
      await GET(new Request("https://3d.cintero.dev/llms.txt"))
    ).text()

    expect(body).not.toMatch(
      /\/shipping|\/returns|\/terms|\/collections|\/search/,
    )
  })
})
