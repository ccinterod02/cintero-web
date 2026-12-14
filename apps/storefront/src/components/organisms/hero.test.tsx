import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Hero, type HeroProps } from "./hero"

const props: HeroProps = {
  headlineStart: "Objetos impresos en 3D para casas con ",
  headlineAccent: "carácter",
  headlineEnd: ".",
  description: "Figuras y decoración pensadas para quedarse.",
  primaryAction: { label: "Ver el catálogo", href: "/es/store" },
  secondaryAction: { label: "Cómo funciona", href: "#como" },
}

describe("Hero", () => {
  it("renders the full headline with the accent word in italic cobalt", () => {
    render(<Hero {...props} />)

    const heading = screen.getByRole("heading", { level: 1 })
    expect(heading).toHaveTextContent(
      "Objetos impresos en 3D para casas con carácter.",
    )
    const accent = screen.getByText("carácter")
    expect(accent.tagName).toBe("EM")
    expect(accent).toHaveClass("text-cobalt")
  })

  it("shows the description", () => {
    render(<Hero {...props} />)

    expect(
      screen.getByText("Figuras y decoración pensadas para quedarse."),
    ).toBeInTheDocument()
  })

  it("offers the catalog as the primary action and the explanation as a text link", () => {
    render(<Hero {...props} />)

    expect(
      screen.getByRole("link", { name: "Ver el catálogo" }),
    ).toHaveAttribute("href", "/es/store")
    expect(screen.getByRole("link", { name: "Cómo funciona" })).toHaveAttribute(
      "href",
      "#como",
    )
  })

  it("shows the hero image when given one", () => {
    render(
      <Hero
        {...props}
        image={{ src: "/hero.png", alt: "Pieza en una casa" }}
      />,
    )

    expect(
      screen.getByRole("img", { name: "Pieza en una casa" }),
    ).toBeInTheDocument()
  })

  it("keeps a sand slot when there is no image", () => {
    const { container } = render(<Hero {...props} />)

    expect(screen.queryByRole("img")).not.toBeInTheDocument()
    expect(container.querySelector("[data-picture-slot]")).toHaveClass(
      "bg-surface-sand",
    )
  })
})
