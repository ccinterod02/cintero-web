import { act, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { HeaderProps } from "@components/organisms/header"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { CurrentLinkHeader } from "./current-link-header"

const pathname = vi.hoisted(() => ({ value: "/es/store" as string | null }))

const retrieveCart = vi.hoisted(() => vi.fn())

vi.mock("@lib/data/cart", () => ({ retrieveCart }))

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { count: number }) =>
    values ? `${key}:${values.count}` : key,
}))

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.value,
}))

const props: HeaderProps = {
  homeHref: "/es",
  navigationLabel: "Principal",
  menuLabel: "Menú",
  links: [
    { label: "Figuras", href: "/es/categories/figuras" },
    { label: "Novedades", href: "/es/store" },
  ],
  cart: { href: "/es/cart", label: "Carrito (0)", count: 0 },
}

describe("CurrentLinkHeader", () => {
  beforeEach(() => {
    pathname.value = "/es/store"
    retrieveCart.mockReset()
    retrieveCart.mockResolvedValue(null)
  })

  it("shows the cart count read in the browser when the server render had none", async () => {
    retrieveCart.mockResolvedValue({
      items: [{ quantity: 2 }, { quantity: 1 }],
    })
    render(<CurrentLinkHeader {...props} />)

    expect(await screen.findByRole("link", { name: "cart:3" })).toHaveAttribute(
      "href",
      "/es/cart",
    )
  })

  it("refreshes the cart count when the cart is updated", async () => {
    retrieveCart.mockResolvedValue({ items: [{ quantity: 1 }] })
    render(<CurrentLinkHeader {...props} />)
    await screen.findByRole("link", { name: "cart:1" })

    retrieveCart.mockResolvedValue({ items: [{ quantity: 4 }] })
    await act(async () => notifyCartUpdated())

    expect(
      await screen.findByRole("link", { name: "cart:4" }),
    ).toBeInTheDocument()
  })

  it("keeps the server rendered count when the cart cannot be read", async () => {
    retrieveCart.mockRejectedValue(new Error("offline"))
    render(
      <CurrentLinkHeader
        {...props}
        cart={{ ...props.cart, label: "x", count: 2 }}
      />,
    )

    await act(async () => {})

    expect(screen.getByRole("link", { name: "x" })).toBeInTheDocument()
  })

  it("marks the link matching the pathname as the current page", () => {
    render(<CurrentLinkHeader {...props} />)

    expect(screen.getByRole("link", { name: "Novedades" })).toHaveAttribute(
      "aria-current",
      "page",
    )
    expect(screen.getByRole("link", { name: "Figuras" })).not.toHaveAttribute(
      "aria-current",
    )
  })

  it("marks no link outside the catalog", () => {
    pathname.value = "/es/cart"
    render(<CurrentLinkHeader {...props} />)

    expect(screen.getByRole("link", { name: "Novedades" })).not.toHaveAttribute(
      "aria-current",
    )
  })
})
