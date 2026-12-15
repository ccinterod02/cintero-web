import { createRequire } from "node:module"
import { describe, expect, it } from "vitest"

const require = createRequire(import.meta.url)
const config = require("../../tailwind.config.js")
const resolveConfig = require("tailwindcss/resolveConfig")

describe("design tokens", () => {
  it("maps the cintero3d colors", () => {
    expect(config.theme.extend.colors).toMatchObject({
      surface: "#F3EEE5",
      "surface-raised": "#FFFFFF",
      "surface-sand": "#E2D5C0",
      ink: "#13221D",
      "ink-muted": "#4F5B56",
      cobalt: "#2A44D4",
      "on-cobalt": "#FFFFFF",
      rose: { DEFAULT: "#F2B8C6" },
      danger: "#B3261E",
    })
  })

  it("keeps the default rose scale the starter still uses", () => {
    const colors = resolveConfig(config).theme.colors
    expect(colors.rose.DEFAULT).toBe("#F2B8C6")
    expect(colors.rose["500"]).toBeDefined()
  })

  it("maps the type scale, font families and radii", () => {
    expect(config.theme.extend.fontSize).toMatchObject({
      "display-xl": ["72px", { lineHeight: "76px", fontWeight: "600" }],
      "display-l": ["40px", { lineHeight: "44px", fontWeight: "600" }],
      "display-m": ["24px", { lineHeight: "30px", fontWeight: "600" }],
      price: ["22px", { lineHeight: "28px", fontWeight: "600" }],
      "body-l": ["19px", { lineHeight: "30px", fontWeight: "400" }],
      body: ["16px", { lineHeight: "24px", fontWeight: "400" }],
      label: ["13px", { lineHeight: "16px", fontWeight: "600" }],
    })
    expect(config.theme.extend.fontFamily.display[0]).toBe(
      "var(--font-display)",
    )
    expect(config.theme.extend.fontFamily.sans[0]).toBe("var(--font-sans)")
    expect(config.theme.extend.borderRadius).toMatchObject({
      sm: "4px",
      md: "6px",
      lg: "8px",
    })
  })
})
