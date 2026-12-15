import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { SortMenu, type SortMenuProps } from "./sort-menu"

const props: SortMenuProps = {
  label: "Ordenar: Novedades",
  navigationLabel: "Ordenar",
  options: [
    { label: "Novedades", href: "/es/store?sortBy=created_at", current: true },
    { label: "Precio: de menor a mayor", href: "/es/store?sortBy=price_asc" },
  ],
}

describe("SortMenu", () => {
  it("shows the current choice in the summary", () => {
    render(<SortMenu {...props} />)

    expect(screen.getByText("Ordenar: Novedades")).toBeInTheDocument()
  })

  it("links every option to its sorted page", () => {
    render(<SortMenu {...props} />)

    expect(
      screen.getByRole("link", {
        name: "Precio: de menor a mayor",
        hidden: true,
      }),
    ).toHaveAttribute("href", "/es/store?sortBy=price_asc")
  })

  it("marks the current option with aria-current", () => {
    render(<SortMenu {...props} />)

    expect(
      screen.getByRole("link", { name: "Novedades", hidden: true }),
    ).toHaveAttribute("aria-current", "true")
  })
})
