import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { ProductDetail } from "./product-detail"

describe("ProductDetail", () => {
  it("lays out the breadcrumb, the gallery, the info and the related slot", () => {
    render(
      <ProductDetail
        breadcrumb={{
          label: "Ruta",
          items: [{ label: "Figuras", href: "/es/categories/figuras" }],
          current: "Dragón",
        }}
        gallery={<div>galería</div>}
        related={<div>relacionados</div>}
      >
        <div>info</div>
      </ProductDetail>,
    )

    expect(screen.getByRole("navigation", { name: "Ruta" })).toBeInTheDocument()
    expect(screen.getByText("galería")).toBeInTheDocument()
    expect(screen.getByText("info")).toBeInTheDocument()
    expect(screen.getByText("relacionados")).toBeInTheDocument()
  })
})
