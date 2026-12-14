import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { HeaderProps } from "@components/organisms/header"
import { CurrentLinkHeader } from "./current-link-header"

const pathname = vi.hoisted(() => ({ value: "/es/store" as string | null }))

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
