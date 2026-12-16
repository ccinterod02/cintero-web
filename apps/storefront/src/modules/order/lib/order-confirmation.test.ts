import { describe, expect, it } from "vitest"
import { toOrderConfirmation } from "./order-confirmation"

const order = (overrides: Record<string, unknown> = {}) =>
  ({
    id: "order_1",
    display_id: 7,
    currency_code: "eur",
    total: 58,
    items: [
      {
        id: "item_1",
        title: "Negro",
        product_title: "Dragón",
        product_handle: "dragon",
        variant_title: "Negro",
        quantity: 2,
        total: 48,
        created_at: "2026-12-01T10:00:00Z",
      },
      {
        id: "item_2",
        title: "Default variant",
        product_title: "Maceta",
        product_handle: "maceta",
        variant_title: "Default variant",
        quantity: 1,
        total: 10,
        created_at: "2026-12-01T09:00:00Z",
      },
    ],
    ...overrides,
  }) as never

describe("toOrderConfirmation", () => {
  it("exposes the display id, currency and total", () => {
    expect(toOrderConfirmation(order(), "es")).toMatchObject({
      displayId: 7,
      currencyCode: "eur",
      total: 58,
    })
  })

  it("maps items to lines reusing the cart line mapping", () => {
    const { lines } = toOrderConfirmation(order(), "es")

    expect(lines.map((line) => line.title)).toEqual(["Dragón", "Maceta"])
    expect(lines[0]).toMatchObject({
      optionsLabel: "Negro",
      quantity: 2,
      total: 48,
      currencyCode: "eur",
    })
  })

  it("exposes the discount total", () => {
    expect(
      toOrderConfirmation(order({ discount_total: 12 }), "es").discountTotal,
    ).toBe(12)
    expect(toOrderConfirmation(order(), "es").discountTotal).toBe(0)
  })

  it("hides the label of a single-variant product using the counts map", () => {
    const withIds = order({
      items: [
        {
          id: "i",
          title: "Único",
          product_title: "Colgante",
          variant_title: "Único",
          product_id: "prod_1",
          quantity: 1,
          total: 5,
        },
      ],
    })

    expect(
      toOrderConfirmation(withIds, "es", { prod_1: 1 }).lines[0].optionsLabel,
    ).toBeUndefined()
    expect(toOrderConfirmation(withIds, "es").lines[0].optionsLabel).toBe(
      "Único",
    )
  })

  it("hides the variant label of a default variant", () => {
    const { lines } = toOrderConfirmation(order(), "es")

    expect(lines[1].optionsLabel).toBeUndefined()
  })
})

describe("toOrderConfirmation without a display id", () => {
  it("falls back to the order id", () => {
    expect(
      toOrderConfirmation(order({ display_id: undefined }), "es").displayId,
    ).toBe("order_1")
  })
})
