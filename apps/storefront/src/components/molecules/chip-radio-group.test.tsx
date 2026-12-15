import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { ChipRadioGroup } from "./chip-radio-group"

const sizes = [
  { id: "S", name: "S" },
  { id: "M", name: "M" },
  { id: "L", name: "L" },
]

describe("ChipRadioGroup", () => {
  it("names the chosen value in its legend", () => {
    render(
      <ChipRadioGroup
        label="Talla"
        options={sizes}
        value="M"
        onChange={vi.fn()}
      />,
    )

    expect(screen.getByRole("group", { name: "Talla: M" })).toBeInTheDocument()
  })

  it("offers one radio per value with the chosen one checked", () => {
    render(
      <ChipRadioGroup
        label="Talla"
        options={sizes}
        value="M"
        onChange={vi.fn()}
      />,
    )

    expect(screen.getAllByRole("radio")).toHaveLength(3)
    expect(screen.getByRole("radio", { name: "M" })).toBeChecked()
    expect(screen.getByRole("radio", { name: "S" })).not.toBeChecked()
  })

  it("reports the value the customer picks", async () => {
    const onChange = vi.fn()
    render(
      <ChipRadioGroup
        label="Talla"
        options={sizes}
        value="M"
        onChange={onChange}
      />,
    )

    await userEvent.click(screen.getByRole("radio", { name: "L" }))

    expect(onChange).toHaveBeenCalledWith("L")
  })
})
