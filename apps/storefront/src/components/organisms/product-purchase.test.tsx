import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { ProductPurchase, type ProductPurchaseProps } from "./product-purchase"

function build(
  overrides: Partial<ProductPurchaseProps> = {},
): ProductPurchaseProps {
  return {
    title: "Dragón articulado",
    price: { amount: 24, currencyCode: "eur", locale: "es" },
    description: "Un dragón para la estantería.",
    optionGroups: [
      {
        id: "color",
        kind: "color",
        label: "Color",
        options: [
          { id: "Negro", name: "Negro", hex: "#13221D" },
          { id: "Azul", name: "Azul", hex: "#2A44D4" },
        ],
        value: "Negro",
        onChange: vi.fn(),
      },
      {
        id: "size",
        kind: "chip",
        label: "Talla",
        options: [
          { id: "S", name: "S" },
          { id: "M", name: "M" },
        ],
        value: "S",
        onChange: vi.fn(),
      },
    ],
    quantity: {
      label: "Cantidad",
      decreaseLabel: "Quitar una",
      increaseLabel: "Añadir una",
      value: 2,
      onChange: vi.fn(),
    },
    action: {
      label: "Añadir al carrito",
      pendingLabel: "Añadiendo…",
      pending: false,
      onClick: vi.fn(),
    },
    ...overrides,
  }
}

describe("ProductPurchase", () => {
  it("shows the title, the price and the description", () => {
    render(<ProductPurchase {...build()} />)

    expect(
      screen.getByRole("heading", { level: 1, name: "Dragón articulado" }),
    ).toBeInTheDocument()
    expect(screen.getByText(/^24,00\s€$/)).toBeInTheDocument()
    expect(
      screen.getByText("Un dragón para la estantería."),
    ).toBeInTheDocument()
  })

  it("renders color options as swatches and other options as chips", () => {
    const { container } = render(<ProductPurchase {...build()} />)

    expect(
      screen.getByRole("group", { name: "Color: Negro" }),
    ).toBeInTheDocument()
    expect(container.querySelectorAll("[data-swatch]")).toHaveLength(2)
    expect(screen.getByRole("group", { name: "Talla: S" })).toBeInTheDocument()
  })

  it("reports the option value the customer picks", async () => {
    const props = build()
    render(<ProductPurchase {...props} />)

    await userEvent.click(screen.getByRole("radio", { name: "M" }))

    expect(props.optionGroups[1].onChange).toHaveBeenCalledWith("M")
  })

  it("shows the quantity and reports changes", async () => {
    const props = build()
    render(<ProductPurchase {...props} />)

    await userEvent.click(screen.getByRole("button", { name: "Añadir una" }))

    expect(props.quantity.onChange).toHaveBeenCalledWith(3)
  })

  it("runs the action when the customer adds to the cart", async () => {
    const props = build()
    render(<ProductPurchase {...props} />)

    await userEvent.click(
      screen.getByRole("button", { name: "Añadir al carrito" }),
    )

    expect(props.action.onClick).toHaveBeenCalledTimes(1)
  })

  it("disables the action with the reason when it cannot be bought", () => {
    render(
      <ProductPurchase
        {...build({
          action: {
            label: "Añadir al carrito",
            pendingLabel: "Añadiendo…",
            pending: false,
            onClick: vi.fn(),
            disabledReason: "Agotado",
          },
        })}
      />,
    )

    const button = screen.getByRole("button", { name: "Añadir al carrito" })
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription("Agotado")
  })

  it("shows the pending label and disables the action while it runs", () => {
    render(
      <ProductPurchase
        {...build({
          action: {
            label: "Añadir al carrito",
            pendingLabel: "Añadiendo…",
            pending: true,
            onClick: vi.fn(),
          },
        })}
      />,
    )

    expect(screen.getByRole("button", { name: "Añadiendo…" })).toBeDisabled()
  })

  it("announces an action error", () => {
    render(
      <ProductPurchase
        {...build({
          action: {
            label: "Añadir al carrito",
            pendingLabel: "Añadiendo…",
            pending: false,
            onClick: vi.fn(),
            errorMessage: "No se ha podido añadir",
          },
        })}
      />,
    )

    expect(screen.getByRole("alert")).toHaveTextContent(
      "No se ha podido añadir",
    )
  })

  it("renders the children after the action", () => {
    render(
      <ProductPurchase {...build()}>
        <p>Detalles extra</p>
      </ProductPurchase>,
    )

    expect(screen.getByText("Detalles extra")).toBeInTheDocument()
  })

  it("omits the price and description when the product has none", () => {
    render(
      <ProductPurchase
        {...build({ price: undefined, description: undefined })}
      />,
    )

    expect(screen.queryByText(/€/)).not.toBeInTheDocument()
  })
})

describe("ProductPurchase confirmation", () => {
  const added = (onDismiss = vi.fn()) => ({
    message: "Dragón articulado se ha añadido al carrito.",
    viewCart: { label: "Ver carrito", href: "/es/cart" },
    dismiss: { label: "Seguir comprando", onClick: onDismiss },
  })

  it("announces the confirmation politely with a cart link", () => {
    render(<ProductPurchase {...build({ added: added() })} />)

    const status = screen.getByRole("status")
    expect(status).toHaveAttribute("aria-live", "polite")
    expect(status).toHaveTextContent(
      "Dragón articulado se ha añadido al carrito.",
    )
    expect(
      within(status).getByRole("link", { name: "Ver carrito" }),
    ).toHaveAttribute("href", "/es/cart")
  })

  it("dismisses the confirmation from the continue shopping button", async () => {
    const onDismiss = vi.fn()
    render(<ProductPurchase {...build({ added: added(onDismiss) })} />)

    await userEvent.click(
      screen.getByRole("button", { name: "Seguir comprando" }),
    )

    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it("shows no confirmation content before adding", () => {
    render(<ProductPurchase {...build()} />)

    expect(screen.queryByRole("link", { name: "Ver carrito" })).toBeNull()
    expect(screen.getByRole("status")).toBeEmptyDOMElement()
  })
})
