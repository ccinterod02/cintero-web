import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { CategoryTile } from "./category-tile"

describe("CategoryTile", () => {
  it("links to the category with its name and action text", () => {
    render(
      <CategoryTile
        href="/es/categories/figuras"
        title="Figuras"
        actionLabel="Ver piezas"
      />,
    )

    const link = screen.getByRole("link", { name: /Figuras/ })
    expect(link).toHaveAttribute("href", "/es/categories/figuras")
    expect(link).toHaveTextContent("Ver piezas")
  })

  it("uses the sand tone by default", () => {
    render(<CategoryTile href="/x" title="Figuras" actionLabel="Ver" />)

    expect(screen.getByRole("link")).toHaveClass("bg-surface-sand")
  })

  it("supports the rose and ink tones", () => {
    render(
      <>
        <CategoryTile href="/a" title="A" actionLabel="Ver" tone="rose" />
        <CategoryTile href="/b" title="B" actionLabel="Ver" tone="ink" />
      </>,
    )

    expect(screen.getByRole("link", { name: /A/ })).toHaveClass("bg-rose")
    expect(screen.getByRole("link", { name: /B/ })).toHaveClass("bg-ink")
  })
})
