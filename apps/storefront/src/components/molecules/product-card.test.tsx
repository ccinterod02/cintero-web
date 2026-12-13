import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { ProductCard, type ProductCardProps } from "./product-card"

const props: ProductCardProps = {
  href: "/es/products/dragon",
  title: "Dragón articulado",
  categoryLabel: "Figura",
  image: { src: "http://localhost:9000/dragon.png", alt: "Dragón articulado" },
  price: { amount: 24, currencyCode: "eur", locale: "es" },
}

describe("ProductCard", () => {
  it("links the title to the product page", () => {
    render(<ProductCard {...props} />)

    expect(
      screen.getByRole("link", { name: "Dragón articulado" })
    ).toHaveAttribute("href", "/es/products/dragon")
  })

  it("shows the category label and the price", () => {
    render(<ProductCard {...props} />)

    expect(screen.getByText("Figura")).toBeInTheDocument()
    expect(screen.getByText(/^24,00\s€$/)).toBeInTheDocument()
  })

  it("shows the product image", () => {
    render(<ProductCard {...props} />)

    expect(screen.getByRole("img", { name: "Dragón articulado", hidden: true })).toHaveAttribute(
      "src",
      expect.stringContaining("dragon.png")
    )
  })

  it("shows a sand placeholder when the product has no image", () => {
    const { container } = render(<ProductCard {...props} image={undefined} />)

    expect(screen.queryByRole("img", { hidden: true })).not.toBeInTheDocument()
    expect(container.querySelector(".bg-surface-sand")).not.toBeNull()
  })

  it("omits the price when the product has none", () => {
    render(<ProductCard {...props} price={undefined} />)

    expect(screen.queryByText(/€/)).not.toBeInTheDocument()
  })

  it("omits the category label when the product has none", () => {
    render(<ProductCard {...props} categoryLabel={undefined} />)

    expect(screen.queryByText("Figura")).not.toBeInTheDocument()
  })
})
