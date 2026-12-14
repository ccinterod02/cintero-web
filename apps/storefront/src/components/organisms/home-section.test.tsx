import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { CategoryBand, HomeSection } from "./home-section"

describe("HomeSection", () => {
  it("renders its title and content", () => {
    render(
      <HomeSection title="Explora">
        <p>Contenido</p>
      </HomeSection>,
    )

    expect(
      screen.getByRole("heading", { level: 2, name: "Explora" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Contenido")).toBeInTheDocument()
  })

  it("shows the action link when given one", () => {
    render(
      <HomeSection
        title="Novedades"
        action={{ label: "Ver todo", href: "/es/store" }}
      >
        <p>Contenido</p>
      </HomeSection>,
    )

    expect(screen.getByRole("link", { name: "Ver todo" })).toHaveAttribute(
      "href",
      "/es/store",
    )
  })

  it("has no link without an action", () => {
    render(
      <HomeSection title="Explora">
        <p>Contenido</p>
      </HomeSection>,
    )

    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })
})

describe("CategoryBand", () => {
  it("joins the category names with middle dots", () => {
    render(<CategoryBand names={["Figuras", "Bustos", "Macetas"]} />)

    expect(screen.getByText("Figuras · Bustos · Macetas")).toBeInTheDocument()
  })

  it("renders nothing without categories", () => {
    const { container } = render(<CategoryBand names={[]} />)

    expect(container).toBeEmptyDOMElement()
  })
})
