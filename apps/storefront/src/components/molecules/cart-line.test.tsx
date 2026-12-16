import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { CartLine, type CartLineProps } from "./cart-line"

const props = (overrides: Partial<CartLineProps> = {}): CartLineProps => ({
  href: "/es/products/dragon",
  title: "Dragón",
  image: { src: "http://localhost/dragon.png", alt: "Dragón" },
  optionsLabel: "Color: Negro",
  price: { amount: 48, currencyCode: "eur", locale: "es" },
  quantity: {
    label: "Cantidad",
    decreaseLabel: "Quitar una",
    increaseLabel: "Añadir una",
    value: 2,
    onChange: vi.fn(),
  },
  remove: { label: "Quitar", onClick: vi.fn() },
  disabled: false,
  ...overrides,
})

describe("CartLine", () => {
  it("links the title and the picture to the product", () => {
    render(<CartLine {...props()} />)

    expect(screen.getByRole("link", { name: "Dragón" })).toHaveAttribute(
      "href",
      "/es/products/dragon",
    )
  })

  it("shows the option values and the price", () => {
    render(<CartLine {...props()} />)

    expect(screen.getByText("Color: Negro")).toBeInTheDocument()
    expect(screen.getByText(/48/)).toBeInTheDocument()
  })

  it("shows the original price struck through next to the discounted one", () => {
    const { container } = render(
      <CartLine
        {...props({
          price: {
            amount: 48,
            currencyCode: "eur",
            locale: "es",
            original: { amount: 60, label: "Antes" },
          },
        })}
      />,
    )

    expect(container.querySelector("s")).toHaveTextContent(/60,00/)
    expect(screen.getByText("Antes")).toHaveClass("sr-only")
    expect(screen.getByText(/^48,00\s€$/)).toBeInTheDocument()
  })

  it("renders a sand placeholder without an image", () => {
    const { container } = render(<CartLine {...props({ image: undefined })} />)

    expect(container.querySelector("img")).toBeNull()
    expect(container.querySelector(".bg-surface-sand")).not.toBeNull()
  })

  it("reports a quantity change and a removal", async () => {
    const onChange = vi.fn()
    const onClick = vi.fn()
    render(
      <CartLine
        {...props({
          quantity: { ...props().quantity, onChange },
          remove: { label: "Quitar", onClick },
        })}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: "Añadir una" }))
    await userEvent.click(screen.getByRole("button", { name: "Quitar" }))

    expect(onChange).toHaveBeenCalledWith(3)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it("disables every control while disabled", () => {
    render(<CartLine {...props({ disabled: true })} />)

    screen.getAllByRole("button").forEach((button) => {
      expect(button).toBeDisabled()
    })
  })

  it("shows an error message as an alert", () => {
    render(<CartLine {...props({ errorMessage: "No se ha podido." })} />)

    expect(screen.getByRole("alert")).toHaveTextContent("No se ha podido.")
  })
})
