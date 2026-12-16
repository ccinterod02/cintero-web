import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  OrderSummaryAside,
  OrderSummaryDetails,
  type OrderSummaryProps,
} from "./order-summary"

const props: OrderSummaryProps = {
  title: "Tu pedido",
  detailsLabel: "Ver resumen (3 piezas)",
  lines: [
    {
      id: "a",
      title: "Dragón",
      image: { src: "https://example.com/a.png", alt: "Dragón" },
      optionsLabel: "Negro / M",
      quantityLabel: "2 ud.",
      price: { amount: 48, currencyCode: "eur", locale: "es" },
    },
    {
      id: "b",
      title: "Gato",
      quantityLabel: "1 ud.",
      price: { amount: 20, currencyCode: "eur", locale: "es" },
    },
  ],
  totalLabel: "Total",
  total: { amount: 68, currencyCode: "eur", locale: "es" },
}

describe("OrderSummaryAside", () => {
  it("lists every line with its variant label, quantity and price", () => {
    render(<OrderSummaryAside {...props} />)

    const aside = screen.getByRole("complementary", { name: "Tu pedido" })
    expect(within(aside).getByText("Dragón")).toBeInTheDocument()
    expect(within(aside).getByText("Negro / M · 2 ud.")).toBeInTheDocument()
    expect(within(aside).getByText("1 ud.")).toBeInTheDocument()
    expect(within(aside).getByText(/48,00/)).toBeInTheDocument()
    expect(within(aside).getByText(/20,00/)).toBeInTheDocument()
  })

  it("shows the thumbnail only when the line has an image", () => {
    render(<OrderSummaryAside {...props} />)

    expect(screen.getAllByRole("img")).toHaveLength(1)
  })

  it("shows the total", () => {
    render(<OrderSummaryAside {...props} />)

    expect(screen.getByText("Total")).toBeInTheDocument()
    expect(screen.getByText(/68,00/)).toBeInTheDocument()
  })
})

describe("OrderSummaryDetails", () => {
  it("is a collapsed details element with the label and the total in the summary", () => {
    const { container } = render(<OrderSummaryDetails {...props} />)

    const details = container.querySelector("details")
    expect(details).not.toHaveAttribute("open")
    const summary = container.querySelector("summary")!
    expect(
      within(summary).getByText("Ver resumen (3 piezas)"),
    ).toBeInTheDocument()
    expect(within(summary).getByText(/68,00/)).toBeInTheDocument()
  })

  it("lists the lines with their variant label and price", () => {
    render(<OrderSummaryDetails {...props} />)

    expect(screen.getByText("Dragón · Negro / M")).toBeInTheDocument()
    expect(screen.getByText("Gato")).toBeInTheDocument()
    expect(screen.getByText(/48,00/)).toBeInTheDocument()
  })
})

describe("OrderSummary discount", () => {
  const discounted: OrderSummaryProps = {
    ...props,
    discount: {
      label: "Descuento",
      amount: { amount: -12, currencyCode: "eur", locale: "es" },
    },
  }

  it("shows the discount row in the aside", () => {
    render(<OrderSummaryAside {...discounted} />)

    expect(screen.getByText("Descuento").parentElement).toHaveTextContent(
      /-12,00/,
    )
  })

  it("shows the discount row in the details", () => {
    render(<OrderSummaryDetails {...discounted} />)

    expect(screen.getByText("Descuento").parentElement).toHaveTextContent(
      /-12,00/,
    )
  })

  it("shows no discount row without a discount", () => {
    render(<OrderSummaryAside {...props} />)

    expect(screen.queryByText("Descuento")).toBeNull()
  })
})
