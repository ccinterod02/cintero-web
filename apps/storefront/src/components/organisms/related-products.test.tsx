import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { RelatedProducts } from "./related-products"

const products = [
  { title: "Dragón", href: "/es/products/dragon" },
  { title: "Búho", href: "/es/products/buho" },
]

describe("RelatedProducts", () => {
  it("shows the heading and one card per product", () => {
    render(
      <RelatedProducts
        titleStart="También te puede "
        titleAccent="gustar"
        products={products}
      />,
    )

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "También te puede gustar",
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Búho" })).toHaveAttribute(
      "href",
      "/es/products/buho",
    )
    expect(screen.getAllByRole("listitem")).toHaveLength(2)
  })

  it("renders nothing without products", () => {
    const { container } = render(
      <RelatedProducts
        titleStart="También te puede "
        titleAccent="gustar"
        products={[]}
      />,
    )

    expect(container).toBeEmptyDOMElement()
  })
})
