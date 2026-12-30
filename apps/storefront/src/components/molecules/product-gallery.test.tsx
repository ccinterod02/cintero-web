import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { ProductGallery } from "./product-gallery"

const images = [
  {
    id: "a",
    src: "http://localhost:9000/a.png",
    alt: "Dragón frente",
    thumbnailLabel: "Ver foto 1",
  },
  {
    id: "b",
    src: "http://localhost:9000/b.png",
    alt: "Dragón perfil",
    thumbnailLabel: "Ver foto 2",
  },
]

describe("ProductGallery", () => {
  it("shows the first image as the main image", () => {
    render(<ProductGallery images={images} />)

    expect(
      screen.getByRole("img", { name: "Dragón frente" }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("img", { name: "Dragón perfil" }),
    ).not.toBeInTheDocument()
  })

  it("offers one thumbnail per image with the first one pressed", () => {
    render(<ProductGallery images={images} />)

    expect(screen.getByRole("button", { name: "Ver foto 1" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    expect(screen.getByRole("button", { name: "Ver foto 2" })).toHaveAttribute(
      "aria-pressed",
      "false",
    )
  })

  it("shows the thumbnail the customer chooses as the main image", async () => {
    render(<ProductGallery images={images} />)

    await userEvent.click(screen.getByRole("button", { name: "Ver foto 2" }))

    expect(
      screen.getByRole("img", { name: "Dragón perfil" }),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Ver foto 2" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
  })

  it("hides the thumbnails when there is a single image", () => {
    render(<ProductGallery images={[images[0]]} />)

    expect(screen.queryAllByRole("button")).toHaveLength(0)
  })

  it("shows a sand placeholder when there are no images", () => {
    const { container } = render(<ProductGallery images={[]} />)

    expect(screen.queryAllByRole("img")).toHaveLength(0)
    expect(container.querySelector("[data-placeholder]")).toHaveClass(
      "bg-surface-sand",
    )
  })

  it("goes back to the first photo when the photos change", async () => {
    const { rerender } = render(<ProductGallery images={images} />)
    await userEvent.click(screen.getByRole("button", { name: "Ver foto 2" }))

    rerender(
      <ProductGallery
        images={[{ ...images[0], id: "c", alt: "Dragón azul" }, images[1]]}
      />,
    )

    expect(screen.getByRole("img", { name: "Dragón azul" })).toBeInTheDocument()

    rerender(<ProductGallery images={images} />)

    expect(screen.getByRole("img", { name: images[0].alt })).toBeInTheDocument()
  })

  it("shows the viewer instead of the photo until a photo is chosen", async () => {
    const onToggle = vi.fn()
    const viewer = {
      openLabel: "Ver en 3D",
      closeLabel: "Ver fotos",
      onToggle,
      content: <p>visor</p>,
    }
    const { rerender } = render(
      <ProductGallery images={images} viewer={{ ...viewer, open: false }} />,
    )
    expect(screen.queryByText("visor")).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Ver en 3D" }))
    expect(onToggle).toHaveBeenLastCalledWith(true)

    rerender(
      <ProductGallery images={images} viewer={{ ...viewer, open: true }} />,
    )
    expect(screen.getByText("visor")).toBeInTheDocument()
    expect(screen.queryAllByRole("img")).toHaveLength(0)
    const second = screen.getByRole("button", { name: "Ver foto 2" })
    expect(second).toHaveAttribute("aria-pressed", "false")
    await userEvent.click(second)
    expect(onToggle).toHaveBeenLastCalledWith(false)
  })
})
