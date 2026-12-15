import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Footer } from "./footer"

describe("Footer", () => {
  it("shows the brand and the footer links", () => {
    render(
      <Footer
        navigationLabel="Pie"
        links={[
          { label: "Cómo funciona", href: "/es/como-funciona" },
          { label: "Contacto", href: "/es/contacto" },
          { label: "Privacidad", href: "/es/privacidad" },
        ]}
      />,
    )

    expect(screen.getByRole("contentinfo")).toHaveTextContent("cintero3d")
    const navigation = screen.getByRole("navigation", { name: "Pie" })
    expect(
      within(navigation)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["Cómo funciona", "/es/como-funciona"],
      ["Contacto", "/es/contacto"],
      ["Privacidad", "/es/privacidad"],
    ])
  })
})
