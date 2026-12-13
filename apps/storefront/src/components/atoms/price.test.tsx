import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Price } from "./price"

describe("Price", () => {
  it("shows the amount in euros the Spanish way", () => {
    render(<Price amount={24} currencyCode="eur" />)

    expect(screen.getByText(/^24,00\s€$/)).toBeInTheDocument()
  })

  it("is set in the display face", () => {
    render(<Price amount={9.9} currencyCode="eur" />)

    expect(screen.getByText(/^9,90\s€$/)).toHaveClass("font-display")
  })
})
