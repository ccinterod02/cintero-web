import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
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

describe("motion", () => {
  const css = readFileSync(
    join(process.cwd(), "src/styles/globals.css"),
    "utf8",
  )

  it("defines one duration and one easing token", () => {
    expect(config.theme.extend.transitionDuration).toMatchObject({
      ui: "180ms",
    })
    expect(config.theme.extend.transitionTimingFunction).toHaveProperty("ui")
  })

  it("scrolls smoothly to in-page anchors and keeps the target clear of the top edge", () => {
    expect(css).toMatch(/html\s*{[^}]*scroll-behavior:\s*smooth/)
    expect(css).toMatch(/\[id\]\s*{[^}]*scroll-margin-top/)
  })

  it("turns every transition, animation and smooth scroll off for reduced motion", () => {
    const block = css.slice(css.indexOf("prefers-reduced-motion"))

    expect(block).toMatch(/transition-duration:\s*0\.01ms\s*!important/)
    expect(block).toMatch(/animation-duration:\s*0\.01ms\s*!important/)
    expect(block).toMatch(/scroll-behavior:\s*auto\s*!important/)
    expect(block).toMatch(/::view-transition-group\(\*\)/)
  })

  it("lets clicks pass through the view transition overlay", () => {
    expect(css).toMatch(/::view-transition\s*{[^}]*pointer-events:\s*none/)
  })

  it("defines the shared interaction classes once", () => {
    for (const name of ["ui-transition", "ui-press", "ui-image-zoom"]) {
      expect(css).toContain(`.${name}`)
    }
  })
})
