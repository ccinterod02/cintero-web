import { describe, expect, it } from "vitest"
import { toCartLines, toCartSummary } from "./cart-view"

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
  ({ currency_code: "eur", subtotal: 40, total: 48, items }) as never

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
      currencyCode: "eur",
    })
  })
})
