import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Price } from "./price"

describe("Price", () => {
  it("shows the amount in euros the Spanish way", () => {
    render(<Price amount={24} currencyCode="eur" locale="es" />)

    expect(screen.getByText(/^24,00\s€$/)).toBeInTheDocument()
  })

  it("is set in the display face", () => {
    render(<Price amount={9.9} currencyCode="eur" locale="es" />)

    expect(screen.getByText(/^9,90\s€$/)).toHaveClass("font-display")
  })

  it("formats the amount for the given locale", () => {
    render(<Price amount={1234.5} currencyCode="usd" locale="en-US" />)

    expect(screen.getByText("$1,234.50")).toBeInTheDocument()
  })
})
