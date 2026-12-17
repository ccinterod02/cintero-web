import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { ProductGalleryContainer } from "./product-gallery-container"
import { ProductPurchaseContainer } from "./product-purchase-container"
import { ProductSelectionProvider } from "./product-selection"

vi.mock("@lib/data/cart", () => ({ addToCart: vi.fn() }))
vi.mock("@lib/util/cart-events", () => ({ notifyCartUpdated: vi.fn() }))

vi.mock("next-intl", () => ({
  useLocale: () => "es",
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${Object.values(values).join(",")}` : key,
}))

const image = (id: string) => ({ id, url: `http://localhost:9000/${id}.png` })

const variant = (
  id: string,
  color: string,
  images: ReturnType<typeof image>[],
) => ({
  id,
  manage_inventory: false,
  calculated_price: {
    calculated_amount: 24,
    original_amount: 24,
    currency_code: "eur",
    calculated_price: { price_list_type: "default" },
  },
  options: [{ id: `color-${color}`, option_id: "color", value: color }],
  images,
})

const colored = {
  id: "prod_1",
  title: "Bandeja",
  options: [
    {
      id: "color",
      title: "Color",
      values: [
        { id: "v1", value: "Negro", metadata: { hex: "#13221D" } },
        { id: "v2", value: "Azul", metadata: { hex: "#2A44D4" } },
      ],
    },
  ],
  variants: [
    variant("var_black", "Negro", [image("black")]),
    variant("var_blue", "Azul", [image("blue")]),
  ],
  images: [image("shared"), image("black"), image("blue")],
}

const renderProduct = (product: object) =>
  render(
    <ProductSelectionProvider product={product as never}>
      <ProductGalleryContainer product={product as never} />
      <ProductPurchaseContainer product={product as never} countryCode="es" />
    </ProductSelectionProvider>,
  )

const mainImageSrc = (title: string) =>
  decodeURIComponent(
    screen.getByRole("img", { name: title }).getAttribute("src") ?? "",
  )

describe("product selection", () => {
  it("shows the photo of the preselected color", () => {
    renderProduct(colored)

    expect(mainImageSrc("Bandeja")).toContain("/black.png")
    expect(
      screen.queryByRole("button", { name: "galleryThumbnail:3" }),
    ).not.toBeInTheDocument()
  })

  it("switches the gallery to the photo of the color the customer picks", async () => {
    renderProduct(colored)

    await userEvent.click(screen.getByRole("radio", { name: "Azul" }))

    expect(mainImageSrc("Bandeja")).toContain("/blue.png")
    expect(screen.getByRole("radio", { name: "Azul" })).toBeChecked()
  })

  it("keeps every photo of a product without colors", () => {
    renderProduct({
      ...colored,
      options: [],
      variants: [{ ...variant("var_1", "Único", []), options: [] }],
    })

    expect(mainImageSrc("Bandeja")).toContain("/shared.png")
    expect(
      screen.getByRole("button", { name: "galleryThumbnail:3" }),
    ).toBeInTheDocument()
  })
})
