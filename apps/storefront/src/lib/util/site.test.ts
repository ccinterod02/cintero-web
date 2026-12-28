import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("next/headers", () => ({ headers: vi.fn() }))

import { buildLanguageAlternates, STORE_NAME } from "./site"

describe("STORE_NAME", () => {
  it("is the cintero3d brand", () => {
    expect(STORE_NAME).toBe("cintero3d")
  })
})

describe("buildLanguageAlternates", () => {
  it("declares each country page in the language of the shop", () => {
    expect(
      buildLanguageAlternates({
        origin: "https://3d.cintero.dev",
        regions: [{ countries: [{ iso_2: "es" }, { iso_2: "pt" }] }],
        locale: "es",
        path: "/products/dragon",
      }),
    ).toEqual({
      "es-ES": "https://3d.cintero.dev/es/products/dragon",
      "es-PT": "https://3d.cintero.dev/pt/products/dragon",
    })
  })
})
