import { render, screen } from "@testing-library/react"
import { markOrderSubmitted } from "@modules/analytics/lib/analytics"
import { describe, expect, it, vi } from "vitest"
import { OrderConfirmationContainer } from "./order-confirmation-container"

vi.mock("next-intl/server", () => ({
  getLocale: async () => "es",
  getTranslations: async () => (key: string, values?: { count?: number }) =>
    values ? `${key}:${values.count}` : key,
}))

const data = {
  displayId: 7,
  currencyCode: "eur",
  total: 58,
  lines: [
    {
      id: "a",
      href: "/es/products/dragon",
      title: "Dragón",
      optionsLabel: "Negro",
      total: 48,
      currencyCode: "eur",
      quantity: 2,
    },
  ],
}

describe("OrderConfirmationContainer", () => {
  it("renders the order number, lines and total from the data", async () => {
    render(await OrderConfirmationContainer({ data, countryCode: "es" }))

    expect(screen.getByText("#7")).toBeInTheDocument()
    expect(screen.getByText("Dragón")).toBeInTheDocument()
    expect(screen.getByText("quantityUnits:2")).toBeInTheDocument()
    expect(screen.getByText(/58,00/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "action" })).toHaveAttribute(
      "href",
      "/es/store",
    )
  })

  it("shows the discount row and the struck original price", async () => {
    const { container } = render(
      await OrderConfirmationContainer({
        data: {
          ...data,
          discountTotal: 12,
          lines: [{ ...data.lines[0], originalTotal: 60 }],
        },
        countryCode: "es",
      }),
    )

    expect(container.querySelector("s")).toHaveTextContent(/60,00/)
    expect(screen.getByText("discount").parentElement).toHaveTextContent(
      /-12,00/,
    )
  })

  it("tracks the order that was just submitted", async () => {
    const track = vi.fn()
    window.umami = { track }
    markOrderSubmitted()

    render(await OrderConfirmationContainer({ data, countryCode: "es" }))

    expect(track).toHaveBeenCalledWith("place_order", {
      revenue: 58,
      currency: "EUR",
    })
    delete window.umami
  })

  it("shows no discount row without a discount", async () => {
    render(await OrderConfirmationContainer({ data, countryCode: "es" }))

    expect(screen.queryByText("discount")).toBeNull()
  })

  it("never renders payment or shipping details", async () => {
    render(await OrderConfirmationContainer({ data, countryCode: "es" }))

    expect(screen.queryByText(/payment|shipping/i)).not.toBeInTheDocument()
  })
})
