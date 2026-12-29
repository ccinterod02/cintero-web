import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import messages from "../../../../messages/es.json"
import { NotFoundContainer } from "./not-found-container"

vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: "NotFound") => (key: string) =>
    key
      .split(".")
      .reduce<unknown>(
        (node, part) => (node as Record<string, unknown>)[part],
        messages[namespace],
      ),
}))

describe("NotFoundContainer", () => {
  it("explains the missing page in Spanish and leads to the catalog", async () => {
    render(await NotFoundContainer({ kind: "page" }))

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "No encontramos esta página",
    )
    expect(
      screen.getByRole("link", { name: "Ver el catálogo" }),
    ).toHaveAttribute("href", "/store")
  })

  it("explains a missing cart", async () => {
    render(await NotFoundContainer({ kind: "cart" }))

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "No encontramos tu carrito",
    )
  })
})
