import { describe, expect, it } from "vitest"
import {
  applyPendingSelection,
  resolveSelectedHref,
  titleForSelection,
} from "./catalog-selection"

const storeHref = "/es/store"
const categories = [
  { name: "Navidad", handle: "navidad", href: "/es/categories/navidad" },
  { name: "Hogar", handle: "hogar", href: "/es/categories/hogar" },
]

describe("resolveSelectedHref", () => {
  it("selects the store link on the store page", () => {
    expect(resolveSelectedHref("/es/store", storeHref, categories)).toBe(
      storeHref,
    )
  })

  it("selects the category of the pathname", () => {
    expect(
      resolveSelectedHref("/es/categories/hogar", storeHref, categories),
    ).toBe("/es/categories/hogar")
  })

  it("selects the top level category for a nested category path", () => {
    expect(
      resolveSelectedHref("/es/categories/hogar/velas", storeHref, categories),
    ).toBe("/es/categories/hogar")
  })

  it("does not match a sibling that only shares a prefix", () => {
    expect(
      resolveSelectedHref("/es/categories/hogares", storeHref, categories),
    ).toBeUndefined()
  })

  it("selects nothing without a pathname", () => {
    expect(resolveSelectedHref(null, storeHref, categories)).toBeUndefined()
  })
})

describe("applyPendingSelection", () => {
  it("keeps the resolved selection without a pending one", () => {
    expect(applyPendingSelection(storeHref, null)).toBe(storeHref)
  })

  it("shows the pending selection while the page has not changed", () => {
    expect(
      applyPendingSelection(storeHref, {
        href: "/es/categories/navidad",
        from: storeHref,
      }),
    ).toBe("/es/categories/navidad")
  })

  it("drops the pending selection once the page changed", () => {
    expect(
      applyPendingSelection("/es/categories/navidad", {
        href: "/es/categories/navidad",
        from: storeHref,
      }),
    ).toBe("/es/categories/navidad")
    expect(
      applyPendingSelection("/es/categories/hogar", {
        href: "/es/categories/navidad",
        from: storeHref,
      }),
    ).toBe("/es/categories/hogar")
  })
})

describe("titleForSelection", () => {
  it("uses the store title for the store link", () => {
    expect(titleForSelection(storeHref, storeHref, categories)).toEqual({
      kind: "all",
    })
  })

  it("uses the category name for a category link", () => {
    expect(
      titleForSelection("/es/categories/hogar", storeHref, categories),
    ).toEqual({ kind: "category", name: "Hogar" })
  })

  it("falls back to the store title when nothing is selected", () => {
    expect(titleForSelection(undefined, storeHref, categories)).toEqual({
      kind: "all",
    })
  })
})
