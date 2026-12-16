import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { CategoryNav, type CategoryNavProps } from "./category-nav"

const props: CategoryNavProps = {
  label: "Categorías",
  items: [
    { label: "Todo", href: "/es/store", current: true },
    { label: "Figuras", href: "/es/categories/figuras" },
    { label: "Macetas", href: "/es/categories/macetas" },
  ],
}

describe("CategoryNav", () => {
  it("is a labelled navigation landmark", () => {
    render(<CategoryNav {...props} />)

    expect(
      screen.getByRole("navigation", { name: "Categorías" }),
    ).toBeInTheDocument()
  })

  it("links every item to its page", () => {
    render(<CategoryNav {...props} />)

    expect(screen.getByRole("link", { name: "Todo" })).toHaveAttribute(
      "href",
      "/es/store",
    )
    expect(screen.getByRole("link", { name: "Macetas" })).toHaveAttribute(
      "href",
      "/es/categories/macetas",
    )
  })

  it("marks only the current item with aria-current page", () => {
    render(<CategoryNav {...props} />)

    expect(screen.getByRole("link", { name: "Todo" })).toHaveAttribute(
      "aria-current",
      "page",
    )
    expect(screen.getByRole("link", { name: "Figuras" })).not.toHaveAttribute(
      "aria-current",
    )
  })

  it("reports the href of the clicked item", () => {
    const onSelect = vi.fn()
    render(<CategoryNav {...props} onSelect={onSelect} />)

    fireEvent.click(screen.getByRole("link", { name: "Macetas" }))

    expect(onSelect).toHaveBeenCalledWith("/es/categories/macetas")
  })
})
