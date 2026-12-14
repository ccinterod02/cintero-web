import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Breadcrumb } from "./breadcrumb"

describe("Breadcrumb", () => {
  it("links every parent and marks the current page", () => {
    render(
      <Breadcrumb
        label="Ruta"
        items={[{ label: "Figuras", href: "/es/categories/figuras" }]}
        current="Dragón"
      />,
    )

    expect(screen.getByRole("navigation", { name: "Ruta" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Figuras" })).toHaveAttribute(
      "href",
      "/es/categories/figuras",
    )
    expect(screen.getByText("Dragón")).toHaveAttribute("aria-current", "page")
  })

  it("shows only the current page when there are no parents", () => {
    render(<Breadcrumb label="Ruta" items={[]} current="Dragón" />)

    expect(screen.queryAllByRole("link")).toHaveLength(0)
    expect(screen.getByText("Dragón")).toBeInTheDocument()
  })
})
