import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  CartSkeleton,
  CatalogResultsSkeleton,
  PageSkeleton,
  ProductSkeleton,
} from "./skeletons"

describe.each([
  ["PageSkeleton", PageSkeleton],
  ["CatalogResultsSkeleton", CatalogResultsSkeleton],
  ["ProductSkeleton", ProductSkeleton],
  ["CartSkeleton", CartSkeleton],
])("%s", (_, Component) => {
  it("marks the page as loading", () => {
    const { container } = render(<Component />)

    expect(container.firstChild).toHaveAttribute("aria-busy", "true")
  })
})

describe("CatalogResultsSkeleton", () => {
  it("shows eight product cards by default", () => {
    const { container } = render(<CatalogResultsSkeleton />)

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
