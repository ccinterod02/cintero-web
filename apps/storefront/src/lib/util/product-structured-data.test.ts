import type { HttpTypes } from "@medusajs/types"
import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("next/headers", () => ({ headers: vi.fn() }))

import { buildProductStructuredData } from "./product-structured-data"

const region = {
  currency_code: "eur",
  metadata: {
    return_window_days: 30,
    shipping_rate: 0,
    handling_days_min: 1,
    handling_days_max: 2,
    transit_days_min: 2,
    transit_days_max: 4,
    free_returns: true,
  },
} as unknown as HttpTypes.StoreRegion

const variant = (id: string, amount: number) =>
  ({
    id,
    title: id,
    sku: `sku-${id}`,
    manage_inventory: false,
    calculated_price: { calculated_amount: amount },
    options: [],
  }) as unknown as HttpTypes.StoreProductVariant

const product = (variants: HttpTypes.StoreProductVariant[]) =>
  ({
    id: "prod_1",
    title: "Dragon",
    description: "A dragon",
    thumbnail: "https://img/dragon.jpg",
    images: [],
    options: [],
    variants,
  }) as unknown as HttpTypes.StoreProduct

type StructuredData = {
  "@type": string
  brand: unknown
  offers: Record<string, unknown> | undefined
  hasVariant: unknown[]
}

const build = (variants: HttpTypes.StoreProductVariant[]) =>
  buildProductStructuredData({
    product: product(variants),
    region,
    productUrl: "https://3d.cintero.dev/es/products/dragon",
  })

describe("buildProductStructuredData", () => {
  it("describes a single variant product with its brand and offer", () => {
    const data = build([variant("v1", 12.5)]) as unknown as StructuredData

    expect(data["@type"]).toBe("Product")
    expect(data.brand).toEqual({ "@type": "Brand", name: "cintero3d" })
    expect(data.offers).toMatchObject({
      "@type": "Offer",
      price: "12.50",
      priceCurrency: "EUR",
    })
  })

  it("does not advertise shipping or return policies on a single offer", () => {
    const data = build([variant("v1", 12.5)]) as unknown as StructuredData

    expect(data.offers).not.toHaveProperty("shippingDetails")
    expect(data.offers).not.toHaveProperty("hasMerchantReturnPolicy")
  })

  it("does not advertise shipping or return policies on variant offers", () => {
    const data = build([
      variant("v1", 10),
      variant("v2", 12),
    ]) as unknown as StructuredData

    expect(data["@type"]).toBe("ProductGroup")
    expect(JSON.stringify(data)).not.toMatch(
      /shippingDetails|hasMerchantReturnPolicy/,
    )
    expect(data.hasVariant).toHaveLength(2)
  })
})
