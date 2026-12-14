import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  CartSkeleton,
  CatalogSkeleton,
  PageSkeleton,
  ProductSkeleton,
} from "./skeletons"

describe.each([
  ["PageSkeleton", PageSkeleton],
  ["CatalogSkeleton", CatalogSkeleton],
  ["ProductSkeleton", ProductSkeleton],
  ["CartSkeleton", CartSkeleton],
])("%s", (_, Component) => {
  it("marks the page as loading", () => {
    const { container } = render(<Component />)

    expect(container.firstChild).toHaveAttribute("aria-busy", "true")
  })
})

describe("CatalogSkeleton", () => {
  it("shows eight product cards by default", () => {
    const { container } = render(<CatalogSkeleton />)

    expect(
      container.querySelectorAll("[data-skeleton='product-card']"),
    ).toHaveLength(8)
  })
})

describe("CartSkeleton", () => {
  it("shows the lines next to the summary", () => {
    const { container } = render(<CartSkeleton />)

    expect(
      container.querySelectorAll("[data-skeleton='cart-line']"),
    ).toHaveLength(2)
    expect(
      container.querySelector("[data-skeleton='cart-summary']"),
    ).not.toBeNull()
  })
})
