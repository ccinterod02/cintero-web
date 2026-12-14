import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Logo } from "./logo"

describe("Logo", () => {
  it("reads as the brand name, with the mark hidden from assistive tech", () => {
    const { container } = render(<Logo />)

    expect(container).toHaveTextContent("cintero3d")
    expect(container.querySelector("svg")).toHaveAttribute(
      "aria-hidden",
      "true",
    )
  })

  it("sets the 3d of the wordmark apart in cobalt italic", () => {
    render(<Logo />)

    const accent = screen.getByText("3d")
    expect(accent.tagName).toBe("EM")
    expect(accent).toHaveClass("text-cobalt")
  })

  it("shows only an accessible mark when asked", () => {
    render(<Logo variant="mark" />)

    expect(screen.getByRole("img", { name: "cintero3d" })).toBeInTheDocument()
    expect(screen.queryByText("3d")).not.toBeInTheDocument()
  })

  it("gives each mark its own nozzle mask", () => {
    const { container } = render(
      <>
        <Logo />
        <Logo />
      </>,
    )

    const ids = Array.from(container.querySelectorAll("mask")).map(
      (mask) => mask.id,
    )
    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
  })
})
