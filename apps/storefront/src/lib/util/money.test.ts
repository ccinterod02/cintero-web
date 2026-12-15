import { describe, expect, it } from "vitest"
import { convertToLocale } from "./money"

describe("convertToLocale", () => {
  it("formats euros the Spanish way", () => {
    expect(
      convertToLocale({ amount: 12.5, currency_code: "eur", locale: "es-ES" }),
    ).toMatch(/^12,50\s€$/)
  })

  it("returns the plain amount when there is no currency", () => {
    expect(convertToLocale({ amount: 12.5, currency_code: "" })).toBe("12.5")
  })
})
