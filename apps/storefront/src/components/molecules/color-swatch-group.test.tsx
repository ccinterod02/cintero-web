import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { ColorSwatchGroup } from "./color-swatch-group"

const colors = [
  { id: "white", name: "Blanco", hex: "#FFFFFF" },
  { id: "black", name: "Negro", hex: "#13221D" },
  { id: "blue", name: "Azul", hex: "#2A44D4" },
]

describe("ColorSwatchGroup", () => {
  it("names the chosen color in its legend", () => {
    render(
      <ColorSwatchGroup
        label="Color"
        options={colors}
        value="black"
        onChange={vi.fn()}
      />,
    )

    expect(
      screen.getByRole("group", { name: "Color: Negro" }),
    ).toBeInTheDocument()
  })

  it("offers one radio per color with the chosen one checked", () => {
    render(
      <ColorSwatchGroup
        label="Color"
        options={colors}
        value="black"
        onChange={vi.fn()}
      />,
    )

    expect(screen.getAllByRole("radio")).toHaveLength(3)
    expect(screen.getByRole("radio", { name: "Negro" })).toBeChecked()
    expect(screen.getByRole("radio", { name: "Blanco" })).not.toBeChecked()
  })

  it("reports the color the customer picks", async () => {
    const onChange = vi.fn()
    render(
      <ColorSwatchGroup
        label="Color"
        options={colors}
        value="black"
        onChange={onChange}
      />,
    )

    await userEvent.click(screen.getByRole("radio", { name: "Azul" }))

    expect(onChange).toHaveBeenCalledWith("blue")
  })

  it("checks nothing when the value is not one of the colors", () => {
    render(
      <ColorSwatchGroup
        label="Color"
        options={colors}
        value="green"
        onChange={vi.fn()}
      />,
    )

    expect(screen.getByRole("group", { name: "Color:" })).toBeInTheDocument()
    expect(
      screen
        .getAllByRole("radio")
        .filter((radio) => (radio as HTMLInputElement).checked),
    ).toHaveLength(0)
  })

  it("paints each swatch with its color", () => {
    const { container } = render(
      <ColorSwatchGroup
        label="Color"
        options={colors}
        value="black"
        onChange={vi.fn()}
      />,
    )

    const swatches = container.querySelectorAll("[data-swatch]")
    expect(swatches[2]).toHaveStyle({ backgroundColor: "#2A44D4" })
  })

  it("splits the swatch of a piece with several colors", () => {
    const { container } = render(
      <ColorSwatchGroup
        label="Color"
        options={[
          { ...colors[0], hexes: ["#FFFFFF", "#13221D"] },
          { ...colors[1], hexes: ["#FFFFFF", "#13221D", "#2A44D4"] },
        ]}
        value="black"
        onChange={vi.fn()}
      />,
    )

    const [two, three] =
      container.querySelectorAll<HTMLElement>("[data-swatch]")
    expect(two.style.backgroundImage).toBe(
      "linear-gradient(135deg, rgb(255, 255, 255) 0%, rgb(255, 255, 255) 50%, rgb(19, 34, 29) 50%, rgb(19, 34, 29) 100%)",
    )
    expect(three.style.backgroundImage).toContain("66.67%")
  })
})
