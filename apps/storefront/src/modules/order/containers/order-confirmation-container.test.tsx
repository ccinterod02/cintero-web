import { render, screen } from "@testing-library/react"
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

  it("never renders payment or shipping details", async () => {
    render(await OrderConfirmationContainer({ data, countryCode: "es" }))

    expect(screen.queryByText(/payment|shipping/i)).not.toBeInTheDocument()
  })
})
