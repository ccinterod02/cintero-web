import { describe, expect, it } from "vitest"
import {
  buildCategoryNavItems,
  buildNextPage,
  buildSortOptions,
  parsePage,
  parseSortBy,
} from "./catalog"

describe("buildCategoryNavItems", () => {
  const categories = [
    { name: "Figuras", handle: "figuras" },
    { name: "Macetas", handle: "macetas" },
  ]

  it("starts with Todo linking to the store", () => {
    const items = buildCategoryNavItems({
      countryCode: "es",
      categories,
      allLabel: "Todo",
    })

    expect(items[0]).toEqual({
      label: "Todo",
      href: "/es/store",
      current: true,
    })
    expect(items.slice(1).map((item) => item.href)).toEqual([
      "/es/categories/figuras",
      "/es/categories/macetas",
    ])
  })

  it("marks the category being viewed as current instead of Todo", () => {
    const items = buildCategoryNavItems({
      countryCode: "es",
      categories,
      allLabel: "Todo",
      currentHandle: "macetas",
    })

    expect(
      items.filter((item) => item.current).map((item) => item.label),
    ).toEqual(["Macetas"])
  })
})

describe("buildSortOptions", () => {
  const labels = {
    created_at: "Novedades",
    price_asc: "Precio: de menor a mayor",
    price_desc: "Precio: de mayor a menor",
  }

  it("links each option with the sortBy parameter and marks the active one", () => {
    const options = buildSortOptions({
      basePath: "/es/store",
      sortBy: "price_asc",
      labels,
    })

    expect(options).toEqual([
      { label: "Novedades", href: "/es/store?sortBy=created_at" },
      {
        label: "Precio: de menor a mayor",
        href: "/es/store?sortBy=price_asc",
        current: true,
      },
      {
        label: "Precio: de mayor a menor",
        href: "/es/store?sortBy=price_desc",
      },
    ])
  })
})

describe("buildNextPage", () => {
  it("returns the next page link keeping the sort", () => {
    expect(
      buildNextPage({
        basePath: "/es/store",
        sortBy: "price_desc",
        page: 1,
        count: 30,
        pageSize: 12,
        label: "Ver más piezas",
      }),
    ).toEqual({
      label: "Ver más piezas",
      href: "/es/store?sortBy=price_desc&page=2",
    })
  })

  it("returns nothing on the last page", () => {
    expect(
      buildNextPage({
        basePath: "/es/store",
        sortBy: "created_at",
        page: 3,
        count: 30,
        pageSize: 12,
        label: "Ver más piezas",
      }),
    ).toBeUndefined()
  })
})

describe("query parsing", () => {
  it("falls back to the latest sort for unknown values", () => {
    expect(parseSortBy("nonsense")).toBe("created_at")
    expect(parseSortBy("price_asc")).toBe("price_asc")
    expect(parseSortBy(undefined)).toBe("created_at")
  })

  it("falls back to the first page for invalid values", () => {
    expect(parsePage("3")).toBe(3)
    expect(parsePage("0")).toBe(1)
    expect(parsePage("abc")).toBe(1)
    expect(parsePage(undefined)).toBe(1)
  })
})
