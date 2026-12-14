import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { TextField } from "./text-field"

describe("TextField", () => {
  it("links its label to the input and passes input attributes through", () => {
    render(
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
      />,
    )

    const input = screen.getByLabelText("Email")
    expect(input).toHaveAttribute("type", "email")
    expect(input).toHaveAttribute("name", "email")
    expect(input).toHaveAttribute("autocomplete", "email")
  })

  it("accepts typed text", async () => {
    render(<TextField label="Nombre y apellidos" name="name" />)

    await userEvent.type(
      screen.getByLabelText("Nombre y apellidos"),
      "Laura Otero",
    )

    expect(screen.getByLabelText("Nombre y apellidos")).toHaveValue(
      "Laura Otero",
    )
  })

  it("describes the input with its hint", () => {
    render(
      <TextField
        label="Teléfono"
        name="phone"
        hint="Te llamamos o escribimos aquí para concretar el pedido."
      />,
    )

    expect(screen.getByLabelText("Teléfono")).toHaveAccessibleDescription(
      "Te llamamos o escribimos aquí para concretar el pedido.",
    )
  })

  it("marks the input invalid and describes it with the error", () => {
    render(
      <TextField
        label="Email"
        name="email"
        hint="Para avisarte de tu pedido."
        error="Escribe un email válido."
      />,
    )

    const input = screen.getByLabelText("Email")
    expect(input).toHaveAttribute("aria-invalid", "true")
    expect(input).toHaveAccessibleDescription(
      "Para avisarte de tu pedido. Escribe un email válido.",
    )
    expect(screen.getByText("Escribe un email válido.")).toHaveClass(
      "text-danger",
    )
  })

  it("is valid when there is no error", () => {
    render(<TextField label="Email" name="email" />)

    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid")
  })
})
