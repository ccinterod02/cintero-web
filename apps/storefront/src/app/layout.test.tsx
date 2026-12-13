import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import RootLayout from "./layout"

vi.mock("next/font/google", () => ({
  Fraunces: () => ({ variable: "display-font" }),
  Instrument_Sans: () => ({ variable: "sans-font" }),
}))

vi.mock("@lib/util/env", () => ({
  getBaseURL: () => "https://3d.cintero.dev",
}))

describe("RootLayout", () => {
  it("renders the page in Spanish with the brand fonts and colors", () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <p>Contenido</p>
      </RootLayout>
    )

    expect(html).toContain('lang="es"')
    expect(html).toContain('class="display-font sans-font"')
    expect(html).toContain(
      '<body class="bg-surface font-sans text-ink antialiased">'
    )
    expect(html).toContain("<p>Contenido</p>")
  })
})
