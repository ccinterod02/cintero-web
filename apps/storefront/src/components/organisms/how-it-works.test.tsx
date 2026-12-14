import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { HowItWorks } from "./how-it-works"

const steps = [
  {
    title: "Eliges tu pieza",
    description: "La que más te guste del catálogo.",
  },
  { title: "Nos haces el pedido", description: "Sin pagar nada en la web." },
  { title: "Te contactamos", description: "Concretamos contigo el pago." },
]

describe("HowItWorks", () => {
  it("is the target of the #como anchor", () => {
    const { container } = render(
      <HowItWorks titleStart="Así " titleAccent="funciona" steps={steps} />,
    )

    expect(container.querySelector("section")).toHaveAttribute("id", "como")
  })

  it("renders the heading with the accent word in italic", () => {
    render(
      <HowItWorks titleStart="Así " titleAccent="funciona" steps={steps} />,
    )

    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Así funciona",
    )
    expect(screen.getByText("funciona").tagName).toBe("EM")
  })

  it("lists the steps in order with their numbers", () => {
    render(
      <HowItWorks titleStart="Así " titleAccent="funciona" steps={steps} />,
    )

    const items = within(screen.getByRole("list")).getAllByRole("listitem")
    expect(items).toHaveLength(3)
    expect(items[0]).toHaveTextContent("01")
    expect(items[0]).toHaveTextContent("Eliges tu pieza")
    expect(items[0]).toHaveTextContent("La que más te guste del catálogo.")
    expect(items[2]).toHaveTextContent("03")
    expect(items[2]).toHaveTextContent("Te contactamos")
  })
})
