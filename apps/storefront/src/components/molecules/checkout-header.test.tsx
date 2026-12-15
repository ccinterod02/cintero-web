import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { CheckoutHeader } from "./checkout-header"

describe("CheckoutHeader", () => {
  it("links back to the cart and to the home page", () => {
    render(
      <CheckoutHeader
        backLink={{ label: "Volver al carrito", href: "/es/cart" }}
        home={{ label: "cintero3d", href: "/es" }}
      />,
    )

    expect(
      screen.getByRole("link", { name: "Volver al carrito" }),
    ).toHaveAttribute("href", "/es/cart")
    expect(screen.getByRole("link", { name: /cintero/ })).toHaveAttribute(
      "href",
      "/es",
    )
  })

  it("has no main navigation", () => {
    render(
      <CheckoutHeader
        backLink={{ label: "Volver al carrito", href: "/es/cart" }}
        home={{ label: "cintero3d", href: "/es" }}
      />,
    )

    expect(screen.queryByRole("navigation")).not.toBeInTheDocument()
  })
})
