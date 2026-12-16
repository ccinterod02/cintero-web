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

  it("shows the photo with its alt text and keeps the name and action", () => {
    render(
      <CategoryTile
        href="/es/categories/navidad"
        title="Navidad"
        actionLabel="Ver piezas"
        image={{ src: "https://api.test/estrella.jpg", alt: "Estrella" }}
      />,
    )

    const link = screen.getByRole("link", { name: /Navidad/ })
    const photo = screen.getByAltText("Estrella")
    expect(photo.getAttribute("src")).toContain("estrella.jpg")
    expect(link).toHaveAttribute("href", "/es/categories/navidad")
    expect(link).toHaveTextContent("Navidad")
    expect(link).toHaveTextContent("Ver piezas")
  })

  it("falls back to the tone color when there is no photo", () => {
    render(
      <CategoryTile href="/x" title="Hogar" actionLabel="Ver" tone="rose" />,
    )

    expect(screen.queryByRole("img")).toBeNull()
    expect(screen.getByRole("link")).toHaveClass("bg-rose")
  })
})
