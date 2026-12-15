import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Catalog, type CatalogProps } from "./catalog"

const props: CatalogProps = {
  titleStart: "Figuras y ",
  titleAccent: "decoración",
  countLabel: "12 piezas",
  categoryNav: {
    label: "Categorías",
    items: [{ label: "Todo", href: "/es/store", current: true }],
  },
  sort: {
    label: "Ordenar: Novedades",
    navigationLabel: "Ordenar",
    options: [{ label: "Novedades", href: "/es/store", current: true }],
  },
  products: [
    {
      title: "Dragón articulado",
      href: "/es/products/dragon",
      price: { amount: 24, currencyCode: "eur", locale: "es" },
    },
    { title: "Maceta geométrica", href: "/es/products/maceta" },
  ],
  nextPage: { label: "Ver más piezas", href: "/es/store?page=2" },
  emptyMessage: "Todavía no hay piezas en esta categoría.",
}

describe("Catalog", () => {
  it("renders the title with the accent word", () => {
    render(<Catalog {...props} />)

    const heading = screen.getByRole("heading", { level: 1 })
    expect(heading).toHaveTextContent("Figuras y decoración")
    expect(heading.querySelector("em")).toHaveTextContent("decoración")
  })

  it("renders a plain title when there is no accent", () => {
    render(<Catalog {...props} titleStart="Figuras" titleAccent={undefined} />)

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      /^Figuras$/,
    )
  })

  it("shows the piece count and nothing about orders", () => {
    render(<Catalog {...props} />)

    expect(screen.getByText("12 piezas")).toBeInTheDocument()
    expect(screen.queryByText(/bajo pedido/i)).not.toBeInTheDocument()
  })

  it("renders one linked card per product", () => {
    render(<Catalog {...props} />)

    expect(
      screen.getByRole("link", { name: "Maceta geométrica" }),
    ).toHaveAttribute("href", "/es/products/maceta")
    expect(screen.getAllByRole("article")).toHaveLength(2)
  })

  it("links to the next page when there is one", () => {
    render(<Catalog {...props} />)

    expect(
      screen.getByRole("link", { name: "Ver más piezas" }),
    ).toHaveAttribute("href", "/es/store?page=2")
  })

  it("shows no next page link on the last page", () => {
    render(<Catalog {...props} nextPage={undefined} />)

    expect(
      screen.queryByRole("link", { name: "Ver más piezas" }),
    ).not.toBeInTheDocument()
  })

  it("shows the empty message instead of the grid when there are no products", () => {
    render(<Catalog {...props} products={[]} nextPage={undefined} />)

    expect(
      screen.getByText("Todavía no hay piezas en esta categoría."),
    ).toBeInTheDocument()
    expect(screen.queryByRole("article")).not.toBeInTheDocument()
  })

  it("includes the category navigation and the sort menu", () => {
    render(<Catalog {...props} />)

    expect(
      screen.getByRole("navigation", { name: "Categorías" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Ordenar: Novedades")).toBeInTheDocument()
  })
})
