import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { CheckoutView, type CheckoutViewProps } from "./checkout-view"

const props: CheckoutViewProps = {
  titleStart: "Finalizar ",
  titleAccent: "pedido",
  summary: {
    title: "Tu pedido",
    detailsLabel: "Ver resumen (1 pieza)",
    lines: [
      {
        id: "a",
        title: "Dragón",
        quantityLabel: "1 ud.",
        price: { amount: 24, currencyCode: "eur", locale: "es" },
      },
    ],
    totalLabel: "Total",
    total: { amount: 24, currencyCode: "eur", locale: "es" },
  },
  form: {
    legend: "Tus datos",
    fields: {
      email: { label: "Email", value: "", onChange: vi.fn() },
      name: { label: "Nombre y apellidos", value: "", onChange: vi.fn() },
      phone: { label: "Teléfono", value: "", onChange: vi.fn() },
    },
    note: "No pagas nada ahora.",
    privacy: {
      checked: false,
      onChange: vi.fn(),
      labelStart: "Acepto la ",
      linkLabel: "política de privacidad",
      href: "/es/privacy",
      labelEnd: ".",
    },
    submit: { label: "Enviar pedido", pending: false },
    onSubmit: vi.fn(),
  },
}

describe("CheckoutView", () => {
  it("renders the title with the accent word", () => {
    render(<CheckoutView {...props} />)

    const heading = screen.getByRole("heading", { level: 1 })
    expect(heading).toHaveTextContent("Finalizar pedido")
    expect(heading.querySelector("em")).toHaveTextContent("pedido")
  })

  it("renders the mobile details, the desktop aside and the form", () => {
    const { container } = render(<CheckoutView {...props} />)

    expect(container.querySelector("details")).toBeInTheDocument()
    expect(
      screen.getByRole("complementary", { name: "Tu pedido" }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText("Email")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Enviar pedido" }),
    ).toBeInTheDocument()
  })
})
