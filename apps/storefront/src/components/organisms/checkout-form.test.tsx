import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { CheckoutForm, type CheckoutFormProps } from "./checkout-form"

const field = (label: string, overrides = {}) => ({
  label,
  value: "",
  onChange: vi.fn(),
  ...overrides,
})

const props = (
  overrides: Partial<CheckoutFormProps> = {},
): CheckoutFormProps => ({
  legend: "Tus datos",
  fields: {
    email: field("Email", { placeholder: "tu@email.com" }),
    name: field("Nombre y apellidos"),
    phone: field("Teléfono", { hint: "Te llamamos o escribimos aquí." }),
  },
  note: "No pagas nada ahora.",
  privacy: {
    checked: false,
    onChange: vi.fn(),
    labelStart: "He leído y acepto la ",
    linkLabel: "política de privacidad",
    href: "/es/privacy",
    labelEnd: ".",
  },
  submit: { label: "Enviar pedido", pending: false },
  onSubmit: vi.fn(),
  ...overrides,
})

describe("CheckoutForm", () => {
  it("renders the labelled fields, the hint and the note", () => {
    render(<CheckoutForm {...props()} />)

    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email")
    expect(screen.getByLabelText("Nombre y apellidos")).toHaveAttribute(
      "autocomplete",
      "name",
    )
    expect(screen.getByLabelText("Teléfono")).toHaveAttribute("type", "tel")
    expect(
      screen.getByText("Te llamamos o escribimos aquí."),
    ).toBeInTheDocument()
    expect(screen.getByText("No pagas nada ahora.")).toBeInTheDocument()
    expect(screen.getByText("Tus datos")).toBeInTheDocument()
  })

  it("links the privacy policy next to a required checkbox", () => {
    render(<CheckoutForm {...props()} />)

    expect(
      screen.getByRole("link", { name: "política de privacidad" }),
    ).toHaveAttribute("href", "/es/privacy")
    expect(screen.getByRole("checkbox")).toBeRequired()
  })

  it("reports typed values and the checkbox state", async () => {
    const user = userEvent.setup()
    const onEmail = vi.fn()
    const onPrivacy = vi.fn()
    const base = props()
    render(
      <CheckoutForm
        {...base}
        fields={{
          ...base.fields,
          email: field("Email", { onChange: onEmail }),
        }}
        privacy={{ ...base.privacy, onChange: onPrivacy }}
      />,
    )

    await user.type(screen.getByLabelText("Email"), "a")
    await user.click(screen.getByRole("checkbox"))

    expect(onEmail).toHaveBeenCalledWith("a")
    expect(onPrivacy).toHaveBeenCalledWith(true)
  })

  it("shows field errors and the privacy error", () => {
    const base = props()
    render(
      <CheckoutForm
        {...base}
        fields={{
          ...base.fields,
          email: field("Email", { error: "Escribe un email válido." }),
        }}
        privacy={{ ...base.privacy, error: "Debes aceptar la política." }}
      />,
    )

    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(
      "Escribe un email válido.",
    )
    expect(screen.getByText("Debes aceptar la política.")).toBeInTheDocument()
  })

  it("submits through the handler without native validation", async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn((event) => event.preventDefault())
    render(<CheckoutForm {...props({ onSubmit })} />)

    await user.click(screen.getByRole("button", { name: "Enviar pedido" }))

    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it("disables the submit button while pending", () => {
    render(
      <CheckoutForm
        {...props({ submit: { label: "Enviar pedido", pending: true } })}
      />,
    )

    expect(screen.getByRole("button", { name: "Enviar pedido" })).toBeDisabled()
  })

  it("shows a general error as an alert", () => {
    render(
      <CheckoutForm {...props({ errorMessage: "No se ha podido enviar." })} />,
    )

    expect(screen.getByRole("alert")).toHaveTextContent(
      "No se ha podido enviar.",
    )
  })
})
