import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { Button, ButtonLink } from "./button"

describe("Button", () => {
  it("does not submit forms unless asked", () => {
    render(<Button>Añadir al carrito</Button>)

    expect(
      screen.getByRole("button", { name: "Añadir al carrito" }),
    ).toHaveAttribute("type", "button")
  })

  it("submits its form when it is a submit button", async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit">Enviar pedido</Button>
      </form>,
    )

    await userEvent.click(screen.getByRole("button", { name: "Enviar pedido" }))

    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it("ignores clicks while disabled", async () => {
    const onClick = vi.fn()
    render(
      <Button disabled onClick={onClick}>
        Continuar
      </Button>,
    )

    await userEvent.click(screen.getByRole("button", { name: "Continuar" }))

    expect(onClick).not.toHaveBeenCalled()
  })

  it("paints the primary action in cobalt and the secondary one as an ink outline", () => {
    render(
      <>
        <Button>Ver el catálogo</Button>
        <Button variant="secondary">Ver más piezas</Button>
      </>,
    )

    expect(screen.getByRole("button", { name: "Ver el catálogo" })).toHaveClass(
      "bg-cobalt",
      "text-on-cobalt",
    )
    expect(screen.getByRole("button", { name: "Ver más piezas" })).toHaveClass(
      "border-ink",
      "bg-transparent",
    )
  })

  it("stretches to the full width when asked", () => {
    render(<Button fullWidth>Añadir al carrito</Button>)

    expect(screen.getByRole("button")).toHaveClass("w-full")
  })
})

describe("ButtonLink", () => {
  it("renders a link that looks like a primary button", () => {
    render(<ButtonLink href="/es/store">Ver el catálogo</ButtonLink>)

    const link = screen.getByRole("link", { name: "Ver el catálogo" })
    expect(link).toHaveAttribute("href", "/es/store")
    expect(link).toHaveClass("bg-cobalt", "text-on-cobalt")
  })
})
