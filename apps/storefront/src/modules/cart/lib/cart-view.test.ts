import { beforeEach, describe, expect, it, vi } from "vitest"
import { toCartLines, toCartSummary } from "./cart-view"
import { loadVariantCounts } from "./variant-counts"

const listProducts = vi.hoisted(() => vi.fn())

vi.mock("@lib/data/products", () => ({ listProducts }))

const item = (overrides: Record<string, unknown> = {}) => ({
  id: "item_1",
  title: "Negro",
  product_title: "Dragón",
  product_handle: "dragon",
  thumbnail: "http://img/dragon.png",
  quantity: 2,
  total: 48,
  created_at: "2026-12-01T10:00:00Z",
  variant_title: "Negro",
  ...overrides,
})

const cart = (items: unknown[]) =>
  ({
    currency_code: "eur",
    region_id: "reg_1",
    subtotal: 40,
    total: 48,
    items,
  }) as never

describe("toCartLines", () => {
  it("maps an item to a line linking to its product", () => {
    expect(toCartLines(cart([item()]), "es")).toEqual([
      {
        id: "item_1",
        href: "/es/products/dragon",
        title: "Dragón",
        image: { src: "http://img/dragon.png", alt: "Dragón" },
        optionsLabel: "Negro",
        total: 48,
        currencyCode: "eur",
        quantity: 2,
      },
    ])
  })

  it("shows a multi-option variant as Medusa titles it", () => {
    const [line] = toCartLines(
      cart([item({ variant_title: "Negro / M" })]),
      "es",
    )

    expect(line.optionsLabel).toBe("Negro / M")
  })

  it("omits the label for the default variant", () => {
    const [line] = toCartLines(
      cart([item({ variant_title: "Default variant" })]),
      "es",
    )

    expect(line.optionsLabel).toBeUndefined()
  })

  it("hides the technical option of a single-variant product", () => {
    const [line] = toCartLines(
      cart([item({ variant_title: "Único", product_id: "prod_1" })]),
      "es",
      { prod_1: 1 },
    )

    expect(line.optionsLabel).toBeUndefined()
  })

  it("keeps the label when the variant count is unknown", () => {
    const [line] = toCartLines(
      cart([item({ variant_title: "Único", product_id: "prod_9" })]),
      "es",
      {},
    )

    expect(line.optionsLabel).toBe("Único")
  })

  it("keeps the label when the product offers a choice", () => {
    const [line] = toCartLines(
      cart([item({ variant_title: "Con lazo", product_id: "prod_1" })]),
      "es",
      { prod_1: 2 },
    )

    expect(line.optionsLabel).toBe("Con lazo")
  })

  it("exposes the original total only when a discount applies", () => {
    const [discounted, plain] = toCartLines(
      cart([
        item({ id: "a", original_total: 60, discount_total: 12, total: 48 }),
        item({ id: "b", original_total: 48, discount_total: 0, total: 48 }),
      ]),
      "es",
    )

    expect(discounted.originalTotal).toBe(60)
    expect(plain.originalTotal).toBeUndefined()
  })

  it("omits the options label and image when missing", () => {
    const [line] = toCartLines(
      cart([item({ variant_title: undefined, thumbnail: null })]),
      "es",
    )

    expect(line.optionsLabel).toBeUndefined()
    expect(line.image).toBeUndefined()
  })

  it("falls back to the item title and to unit price times quantity", () => {
    const [line] = toCartLines(
      cart([
        item({
          product_title: undefined,
          total: undefined,
          unit_price: 20,
          product_handle: undefined,
        }),
      ]),
      "es",
    )

    expect(line.title).toBe("Negro")
    expect(line.total).toBe(40)
    expect(line.href).toBe("/es/store")
  })

  it("lists the newest item first", () => {
    const lines = toCartLines(
      cart([
        item({ id: "old", created_at: "2026-12-01T10:00:00Z" }),
        item({ id: "new", created_at: "2026-12-02T10:00:00Z" }),
      ]),
      "es",
    )

    expect(lines.map((line) => line.id)).toEqual(["new", "old"])
  })

  it("returns no lines for a missing cart", () => {
    expect(toCartLines(null, "es")).toEqual([])
  })
})

describe("toCartSummary", () => {
  it("reads subtotal, total and currency", () => {
    expect(toCartSummary(cart([item()]))).toEqual({
      subtotal: 40,
      total: 48,
      discountTotal: 0,
      currencyCode: "eur",
    })
  })

  it("reads the discount total", () => {
    expect(
      toCartSummary({
        currency_code: "eur",
        subtotal: 60,
        total: 48,
        discount_total: 12,
      } as never).discountTotal,
    ).toBe(12)
  })
})

describe("loadVariantCounts", () => {
  beforeEach(() => {
    listProducts.mockReset()
  })

  it("fetches each distinct product once and maps ids to variant counts", async () => {
    listProducts.mockResolvedValue({
      response: {
        products: [
          { id: "prod_1", variants: [{ id: "a" }] },
          { id: "prod_2", variants: [{ id: "b" }, { id: "c" }] },
        ],
      },
    })

    const counts = await loadVariantCounts(
      cart([
        item({ id: "x", product_id: "prod_1" }),
        item({ id: "y", product_id: "prod_2" }),
        item({ id: "z", product_id: "prod_1" }),
      ]),
    )

    expect(counts).toEqual({ prod_1: 1, prod_2: 2 })
    expect(listProducts).toHaveBeenCalledTimes(1)
    expect(listProducts).toHaveBeenCalledWith({
      regionId: "reg_1",
      queryParams: {
        id: ["prod_1", "prod_2"],
        limit: 2,
        fields: "id,*variants",
      },
    })
  })

  it("returns no counts without items and does not fetch", async () => {
    expect(await loadVariantCounts(cart([]))).toEqual({})
    expect(listProducts).not.toHaveBeenCalled()
  })

  it("returns no counts when the lookup fails", async () => {
    listProducts.mockImplementation(async () => {
      throw new Error("boom")
    })

    expect(
      await loadVariantCounts(cart([item({ product_id: "prod_1" })])),
    ).toEqual({})
  })
})
