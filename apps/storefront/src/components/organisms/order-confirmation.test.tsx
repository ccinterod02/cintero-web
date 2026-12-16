import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  OrderConfirmation,
  type OrderConfirmationProps,
} from "./order-confirmation"

const price = (amount: number) => ({
  amount,
  currencyCode: "eur",
  locale: "es",
})

const props = (
  overrides: Partial<OrderConfirmationProps> = {},
): OrderConfirmationProps => ({
  titleStart: "Pedido ",
  titleAccent: "recibido",
  orderNumber: { label: "Número de pedido:", value: "#12" },
  message: "Te contactaremos pronto.",
  stepsLabel: "Estado del pedido",
  steps: [
    { title: "Recibido", description: "Hemos recibido tu pedido." },
    { title: "Te contactamos", description: "Concretamos el pago." },
    { title: "Lo imprimimos", description: "Capa a capa." },
  ],
  summary: {
    title: "Tu pedido",
    lines: [
      {
        id: "a",
        title: "Dragón",
        optionsLabel: "Negro",
        quantityLabel: "2 ud.",
        price: price(48),
      },
      { id: "b", title: "Maceta", quantityLabel: "1 ud.", price: price(10) },
    ],
    totalLabel: "Total",
    total: price(58),
  },
  action: { label: "Seguir explorando", href: "/es/store" },
  ...overrides,
})

describe("OrderConfirmation", () => {
  it("renders the title with the accent word", () => {
    render(<OrderConfirmation {...props()} />)

    expect(
      screen.getByRole("heading", { level: 1, name: "Pedido recibido" }),
    ).toBeInTheDocument()
  })

  it("renders the order number and the contact message", () => {
    render(<OrderConfirmation {...props()} />)

    expect(screen.getByText("Número de pedido:")).toBeInTheDocument()
    expect(screen.getByText("#12")).toBeInTheDocument()
    expect(screen.getByText("Te contactaremos pronto.")).toBeInTheDocument()
  })

  it("renders the steps as an ordered list with the first one current", () => {
    render(<OrderConfirmation {...props()} />)

    const list = screen.getByRole("list", { name: "Estado del pedido" })
    const items = within(list).getAllByRole("listitem")

    expect(items).toHaveLength(3)
    expect(items[0]).toHaveAttribute("aria-current", "step")
    expect(items[1]).not.toHaveAttribute("aria-current")
    expect(within(items[2]).getByText("Lo imprimimos")).toBeInTheDocument()
  })

  it("renders one row per item with its variant label, quantity and price", () => {
    render(<OrderConfirmation {...props()} />)

    const rows = within(
      screen.getByRole("list", { name: "Tu pedido" }),
    ).getAllByRole("listitem")

    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText("Dragón")).toBeInTheDocument()
    expect(within(rows[0]).getByText("Negro")).toBeInTheDocument()
    expect(within(rows[0]).getByText("2 ud.")).toBeInTheDocument()
    expect(within(rows[0]).getByText(/48,00/)).toBeInTheDocument()
    expect(within(rows[1]).queryByText("Negro")).not.toBeInTheDocument()
  })

  it("renders the order total", () => {
    render(<OrderConfirmation {...props()} />)

    expect(screen.getByText("Total")).toBeInTheDocument()
    expect(screen.getByText(/58,00/)).toBeInTheDocument()
  })

  it("shows a discount row before the total when there is a discount", () => {
    const base = props()
    render(
      <OrderConfirmation
        {...props({
          summary: {
            ...base.summary,
            discount: { label: "Descuento", amount: price(-12) },
          },
        })}
      />,
    )

    expect(screen.getByText("Descuento").parentElement).toHaveTextContent(
      /-12,00/,
    )
  })

  it("shows no discount row without a discount", () => {
    render(<OrderConfirmation {...props()} />)

    expect(screen.queryByText("Descuento")).toBeNull()
  })

  it("links to the store", () => {
    render(<OrderConfirmation {...props()} />)

    expect(
      screen.getByRole("link", { name: "Seguir explorando" }),
    ).toHaveAttribute("href", "/es/store")
  })
})
