import type { HttpTypes } from "@medusajs/types"
import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("next/headers", () => ({ headers: vi.fn() }))

import { renderProductMarkdown } from "./product-markdown"

const region = {
  currency_code: "eur",
  metadata: {
    return_window_days: 30,
    shipping_rate: 0,
    handling_days_min: 1,
    handling_days_max: 2,
    transit_days_min: 2,
    transit_days_max: 4,
  },
} as unknown as HttpTypes.StoreRegion

const product = {
  id: "prod_1",
  handle: "dragon",
  title: "Dragon",
  description: "A dragon",
  options: [],
  variants: [
    {
      id: "v1",
      title: "v1",
      sku: "s1",
      manage_inventory: false,
      calculated_price: { calculated_amount: 12.5 },
      options: [],
    },
  ],
} as unknown as HttpTypes.StoreProduct

const render = () =>
  renderProductMarkdown({
    product,
    region,
    origin: "https://3d.cintero.dev",
    countryCode: "es",
  })

describe("renderProductMarkdown", () => {
  it("lists the product and its variant", () => {
    const markdown = render()

    expect(markdown).toContain("Dragon")
    expect(markdown).toContain("v1")
    expect(markdown).toContain("https://3d.cintero.dev/es/privacy")
    expect(markdown).toContain("https://3d.cintero.dev/es/contact")
  })

  it("does not publish template shipping or returns policies", () => {
    const markdown = render()

    expect(markdown).not.toMatch(
      /Shipping|Returns|Return policy|Terms of service/,
    )
    expect(markdown).not.toMatch(/\/shipping|\/returns|\/terms/)
  })
})
