import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { CatalogShell, type CatalogShellProps } from "./catalog-shell"

const navigation = vi.hoisted(() => ({ pathname: "/es/store" }))

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}))

const props: Omit<CatalogShellProps, "children"> = {
  storeHref: "/es/store",
  allLabel: "Todo",
  allTitle: { start: "Figuras y ", accent: "decoración" },
  navigationLabel: "Categorías",
  categories: [
    { name: "Navidad", handle: "navidad", href: "/es/categories/navidad" },
    { name: "Hogar", handle: "hogar", href: "/es/categories/hogar" },
  ],
}

describe("CatalogShell", () => {
  beforeEach(() => {
    navigation.pathname = "/es/store"
  })

  it("titles the store page with the accent and marks Todo as current", () => {
    render(
      <CatalogShell {...props}>
        <p>grid</p>
      </CatalogShell>,
    )

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Figuras y decoración",
    )
    expect(screen.getByRole("link", { name: "Todo" })).toHaveAttribute(
      "aria-current",
      "page",
    )
    expect(screen.getByText("grid")).toBeInTheDocument()
  })

  it("titles a category page with its name", () => {
    navigation.pathname = "/es/categories/hogar"
    render(<CatalogShell {...props}>{null}</CatalogShell>)

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      /^Hogar$/,
    )
    expect(screen.getByRole("link", { name: "Hogar" })).toHaveAttribute(
      "aria-current",
      "page",
    )
  })

  it("shows the clicked category as selected before the page changes", () => {
    render(<CatalogShell {...props}>{null}</CatalogShell>)

    fireEvent.click(screen.getByRole("link", { name: "Navidad" }))

    expect(screen.getByRole("link", { name: "Navidad" })).toHaveAttribute(
      "aria-current",
      "page",
    )
    expect(screen.getByRole("link", { name: "Todo" })).not.toHaveAttribute(
      "aria-current",
    )
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      /^Navidad$/,
    )
  })

  it("follows the page again after going back to where the click started", () => {
    const { rerender } = render(<CatalogShell {...props}>{null}</CatalogShell>)

    fireEvent.click(screen.getByRole("link", { name: "Navidad" }))
    navigation.pathname = "/es/categories/navidad"
    rerender(<CatalogShell {...props}>{null}</CatalogShell>)
    navigation.pathname = "/es/store"
    rerender(<CatalogShell {...props}>{null}</CatalogShell>)

    expect(screen.getByRole("link", { name: "Todo" })).toHaveAttribute(
      "aria-current",
      "page",
    )
    expect(screen.getByRole("link", { name: "Navidad" })).not.toHaveAttribute(
      "aria-current",
    )
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Figuras y decoración",
    )
  })
})
