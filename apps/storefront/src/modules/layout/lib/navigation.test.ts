import { describe, expect, it } from "vitest"
import {
  buildFooterLinks,
  buildNavigationLinks,
  countCartItems,
  markCurrentLink,
} from "./navigation"

describe("buildNavigationLinks", () => {
  it("lists the categories followed by the news link, all under the country code", () => {
    const links = buildNavigationLinks({
      countryCode: "es",
      categories: [
        { name: "Figuras", handle: "figuras" },
        { name: "Decoración", handle: "decoracion" },
      ],
      newsLabel: "Novedades",
    })

    expect(links).toEqual([
      { label: "Figuras", href: "/es/categories/figuras" },
      { label: "Decoración", href: "/es/categories/decoracion" },
      { label: "Novedades", href: "/es/store" },
    ])
  })

  it("keeps only the news link when there are no categories", () => {
    expect(
      buildNavigationLinks({
        countryCode: "es",
        categories: [],
        newsLabel: "Novedades",
      }),
    ).toEqual([{ label: "Novedades", href: "/es/store" }])
  })
})

describe("buildFooterLinks", () => {
  it("points the footer links at localized paths", () => {
    expect(
      buildFooterLinks({
        countryCode: "es",
        labels: {
          howItWorks: "Cómo funciona",
          contact: "Contacto",
          privacy: "Privacidad",
        },
      }),
    ).toEqual([
      { label: "Cómo funciona", href: "/es#como" },
      { label: "Contacto", href: "/es/contact" },
      { label: "Privacidad", href: "/es/privacy" },
    ])
  })
})

describe("countCartItems", () => {
  it("is zero without a cart", () => {
    expect(countCartItems(null)).toBe(0)
  })

  it("is zero for a cart without items", () => {
    expect(countCartItems({})).toBe(0)
  })

  it("sums the quantities of the items", () => {
    expect(countCartItems({ items: [{ quantity: 2 }, { quantity: 3 }] })).toBe(
      5,
    )
  })
})

describe("markCurrentLink", () => {
  const links = [
    { label: "Figuras", href: "/es/categories/figuras" },
    { label: "Novedades", href: "/es/store" },
  ]

  it("marks the link whose href equals the pathname", () => {
    expect(
      markCurrentLink(links, "/es/store").map((link) => link.current),
    ).toEqual([undefined, true])
  })

  it("marks a link when the pathname is below its href", () => {
    expect(
      markCurrentLink(links, "/es/categories/figuras/dragones")[0].current,
    ).toBe(true)
  })

  it("does not match a sibling that only shares a prefix", () => {
    expect(markCurrentLink(links, "/es/storefront")[1].current).toBeUndefined()
  })

  it("marks nothing without a pathname", () => {
    expect(markCurrentLink(links, null).some((link) => link.current)).toBe(
      false,
    )
  })
})
