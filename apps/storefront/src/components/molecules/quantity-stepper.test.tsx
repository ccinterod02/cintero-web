import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { QuantityStepper } from "./quantity-stepper"

const labels = {
  label: "Cantidad",
  decreaseLabel: "Quitar una",
  increaseLabel: "Añadir una",
}

describe("QuantityStepper", () => {
  it("shows the quantity inside a labelled group", () => {
    render(<QuantityStepper {...labels} value={2} onChange={vi.fn()} />)

    expect(screen.getByRole("group", { name: "Cantidad" })).toHaveTextContent(
      "2",
    )
  })

  it("asks for one more or one less", async () => {
    const onChange = vi.fn()
    render(<QuantityStepper {...labels} value={2} onChange={onChange} />)

    await userEvent.click(screen.getByRole("button", { name: "Añadir una" }))
    await userEvent.click(screen.getByRole("button", { name: "Quitar una" }))

    expect(onChange).toHaveBeenNthCalledWith(1, 3)
    expect(onChange).toHaveBeenNthCalledWith(2, 1)
  })

  it("does not go below the minimum", async () => {
    const onChange = vi.fn()
    render(<QuantityStepper {...labels} value={1} onChange={onChange} />)

    const decrease = screen.getByRole("button", { name: "Quitar una" })
    await userEvent.click(decrease)

    expect(decrease).toBeDisabled()
    expect(onChange).not.toHaveBeenCalled()
  })

  it("stops at 99 when no maximum is given", async () => {
    const onChange = vi.fn()
    render(<QuantityStepper {...labels} value={99} onChange={onChange} />)

    const increase = screen.getByRole("button", { name: "Añadir una" })
    await userEvent.click(increase)

    expect(increase).toBeDisabled()
    expect(onChange).not.toHaveBeenCalled()
  })

  it("does not go above the maximum", async () => {
    const onChange = vi.fn()
    render(
      <QuantityStepper {...labels} value={9} max={9} onChange={onChange} />,
    )

    const increase = screen.getByRole("button", { name: "Añadir una" })
    await userEvent.click(increase)

    expect(increase).toBeDisabled()
    expect(onChange).not.toHaveBeenCalled()
  })

  it("disables both buttons when disabled", () => {
    render(
      <QuantityStepper {...labels} value={2} onChange={vi.fn()} disabled />,
    )

    expect(screen.getByRole("button", { name: "Añadir una" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Quitar una" })).toBeDisabled()
  })
})
