import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { Header, type HeaderProps } from "./header"

const props: HeaderProps = {
  homeHref: "/es",
  navigationLabel: "Principal",
  menuLabel: "Menú",
  links: [
    { label: "Figuras", href: "/es/categories/figuras", current: true },
    { label: "Decoración", href: "/es/categories/decoracion" },
    { label: "Novedades", href: "/es/store" },
  ],
  cart: { href: "/es/cart", label: "Carrito (2)", count: 2 },
}

describe("Header", () => {
  it("links the brand to the home page", () => {
    render(<Header {...props} />)

    expect(screen.getByRole("link", { name: "cintero3d" })).toHaveAttribute(
      "href",
      "/es",
    )
  })

  it("lists the catalog links in the main navigation and marks the current one", () => {
    render(<Header {...props} />)

    const navigation = screen.getByRole("navigation", { name: "Principal" })
    const links = within(navigation).getAllByRole("link")
    expect(links.map((link) => link.textContent)).toEqual([
      "Figuras",
      "Decoración",
      "Novedades",
    ])
    expect(
      within(navigation).getByRole("link", { name: "Figuras" }),
    ).toHaveAttribute("aria-current", "page")
    expect(
      within(navigation).getByRole("link", { name: "Decoración" }),
    ).not.toHaveAttribute("aria-current")
  })

  it("links to the cart with its count", () => {
    render(<Header {...props} />)

    expect(screen.getByRole("link", { name: "Carrito (2)" })).toHaveAttribute(
      "href",
      "/es/cart",
    )
    expect(
      screen.getByText("2", { selector: "[data-cart-count]" }),
    ).toBeInTheDocument()
  })

  it("shows no count badge when the cart is empty", () => {
    const { container } = render(
      <Header
        {...props}
        cart={{ href: "/es/cart", label: "Carrito (0)", count: 0 }}
      />,
    )

    expect(container.querySelector("[data-cart-count]")).toBeNull()
  })

  it("opens and closes the navigation from the menu button on small screens", async () => {
    render(<Header {...props} />)

    const button = screen.getByRole("button", { name: "Menú" })
    const navigation = screen.getByRole("navigation", { name: "Principal" })
    expect(button).toHaveAttribute("aria-expanded", "false")
    expect(button).toHaveAttribute("aria-controls", navigation.id)
    expect(navigation).toHaveClass("hidden")

    await userEvent.click(button)
    expect(button).toHaveAttribute("aria-expanded", "true")
    expect(navigation).not.toHaveClass("hidden")

    await userEvent.click(button)
    expect(button).toHaveAttribute("aria-expanded", "false")
    expect(navigation).toHaveClass("hidden")
  })
})
