import { render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { CartView, type CartViewProps } from "./cart-view"

const line = (id: string) => ({
  id,
  href: `/es/products/${id}`,
  title: `Pieza ${id}`,
  price: { amount: 24, currencyCode: "eur", locale: "es" },
  quantity: {
    label: "Cantidad",
    decreaseLabel: "Quitar una",
    increaseLabel: "Añadir una",
    value: 1,
    onChange: vi.fn(),
  },
  remove: { label: "Quitar", onClick: vi.fn() },
  disabled: false,
})

const props = (overrides: Partial<CartViewProps> = {}): CartViewProps => ({
  titleStart: "Tu ",
  titleAccent: "carrito",
  countLabel: "2 piezas",
  lines: [line("a"), line("b")],
  summary: {
    title: "Resumen",
    subtotalLabel: "Subtotal",
    subtotal: { amount: 48, currencyCode: "eur", locale: "es" },
    totalLabel: "Total",
    total: { amount: 48, currencyCode: "eur", locale: "es" },
    note: "No pagas nada ahora.",
    checkout: { label: "Continuar", href: "/es/checkout" },
    continueShopping: { label: "Seguir comprando", href: "/es/store" },
  },
  empty: {
    message: "Tu carrito está vacío.",
    action: { label: "Ver el catálogo", href: "/es/store" },
  },
  ...overrides,
})

describe("CartView", () => {
  it("renders the title with the accent word and the count", () => {
    render(<CartView {...props()} />)

    expect(
      screen.getByRole("heading", { level: 1, name: "Tu carrito" }),
    ).toBeInTheDocument()
    expect(screen.getByText("2 piezas")).toBeInTheDocument()
  })

  it("renders one row per line", () => {
    render(<CartView {...props()} />)

    expect(screen.getAllByRole("listitem")).toHaveLength(2)
  })

  it("renders the summary with the note and both links", () => {
    render(<CartView {...props()} />)

    const summary = screen.getByRole("complementary", { name: "Resumen" })
    expect(within(summary).getByText("Subtotal")).toBeInTheDocument()
    expect(within(summary).getByText("Total")).toBeInTheDocument()
    expect(
      within(summary).getByText("No pagas nada ahora."),
    ).toBeInTheDocument()
    expect(
      within(summary).getByRole("link", { name: "Continuar" }),
    ).toHaveAttribute("href", "/es/checkout")
    expect(
      within(summary).getByRole("link", { name: "Seguir comprando" }),
    ).toHaveAttribute("href", "/es/store")
  })

  it("shows a discount row with the negative amount when there is a discount", () => {
    const base = props()
    render(
      <CartView
        {...props({
          summary: {
            ...base.summary,
            discount: {
              label: "Descuento",
              amount: { amount: -12, currencyCode: "eur", locale: "es" },
            },
          },
        })}
      />,
    )

    const summary = screen.getByRole("complementary", { name: "Resumen" })
    const row = within(summary).getByText("Descuento").parentElement!
    expect(row).toHaveTextContent(/-12,00/)
  })

  it("shows no discount row without a discount", () => {
    render(<CartView {...props()} />)

    expect(screen.queryByText("Descuento")).toBeNull()
  })

  it("shows the empty state without lines or summary", () => {
    render(<CartView {...props({ lines: [] })} />)

    expect(screen.getByText("Tu carrito está vacío.")).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "Ver el catálogo" }),
    ).toHaveAttribute("href", "/es/store")
    expect(screen.queryByRole("complementary")).toBeNull()
    expect(screen.queryByText("2 piezas")).toBeNull()
  })
})
