import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ProductGalleryContainer } from "./product-gallery-container"
import { ProductPurchaseContainer } from "./product-purchase-container"
import { ProductSelectionProvider } from "./product-selection"

const createModelScene = vi.hoisted(() => vi.fn())

vi.mock("@modules/products/lib/model-scene", () => ({ createModelScene }))
vi.mock("@lib/data/cart", () => ({ addToCart: vi.fn() }))
vi.mock("@lib/util/cart-events", () => ({ notifyCartUpdated: vi.fn() }))
vi.mock("next-intl", () => ({
  useLocale: () => "es",
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${Object.values(values).join(",")}` : key,
}))

const variant = (color: string, height: number) => ({
  id: `${color}-${height}`,
  manage_inventory: false,
  height,
  options: [
    { option_id: "color", value: color },
    { option_id: "size", value: `${height} cm` },
  ],
  images: [{ id: color, url: `http://localhost:9000/${color}.png` }],
})

const values = (...names: string[]) =>
  names.map((value) => ({ id: value, value }))

const product = {
  id: "prod_1",
  title: "Ciervo",
  options: [
    { id: "color", title: "Color", values: values("Negro", "Azul") },
    { id: "size", title: "Altura", values: values("15 cm", "20 cm") },
  ],
  variants: [
    variant("Negro", 15),
    variant("Negro", 20),
    variant("Azul", 15),
    variant("Azul", 20),
  ],
  images: [
    { id: "Negro", url: "http://localhost:9000/Negro.png" },
    { id: "Azul", url: "http://localhost:9000/Azul.png" },
  ],
}

const black = { cuerpo: { hex: "#000000", roughness: 0.7 } }
const blue = { cuerpo: { hex: "#0000FF", roughness: 0.7 } }

const model = {
  version: "v1",
  size: { width: 100, depth: 80, height: 200 },
  finishes: {
    "Negro-15": black,
    "Negro-20": black,
    "Azul-15": blue,
    "Azul-20": blue,
  },
}

const page = (shown: typeof model | null) => (
  <ProductSelectionProvider product={product as never}>
    <ProductGalleryContainer product={product as never} model={shown} />
    <ProductPurchaseContainer product={product as never} countryCode="es" />
  </ProductSelectionProvider>
)

const renderProduct = (withModel = true) =>
  render(page(withModel ? model : null))

const open = () =>
  userEvent.click(screen.getByRole("button", { name: "viewer.open" }))

describe("3D viewer", () => {
  const scene = {
    setHeight: vi.fn(),
    setFinishes: vi.fn(),
    showMeasures: vi.fn(),
    center: vi.fn(),
    dispose: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
    createModelScene.mockResolvedValue(scene)
  })

  it("offers nothing when the product has no model", () => {
    renderProduct(false)

    expect(
      screen.queryByRole("button", { name: "viewer.open" }),
    ).not.toBeInTheDocument()
  })

  it("loads nothing until the customer asks for it", async () => {
    renderProduct()
    expect(createModelScene).not.toHaveBeenCalled()

    await open()

    expect(createModelScene).toHaveBeenCalledWith(
      expect.objectContaining({
        src: "/api/product-models/prod_1/v1",
        size: model.size,
        tallest: 20,
      }),
    )
    expect(scene.setHeight).toHaveBeenLastCalledWith(15)
    expect(scene.setFinishes).toHaveBeenLastCalledWith(black)
    expect(screen.queryByText("viewer.loading")).not.toBeInTheDocument()
  })

  it("follows the colour and the size without loading again", async () => {
    renderProduct()
    await open()

    await userEvent.click(screen.getByRole("radio", { name: "Azul" }))
    await userEvent.click(screen.getByRole("radio", { name: "20 cm" }))

    expect(scene.setFinishes).toHaveBeenLastCalledWith(blue)
    expect(scene.setHeight).toHaveBeenLastCalledWith(20)
    expect(createModelScene).toHaveBeenCalledTimes(1)
    expect(scene.dispose).not.toHaveBeenCalled()
  })

  it("keeps the scene when the page refreshes with the same model", async () => {
    const { rerender } = renderProduct()
    await open()

    rerender(page(structuredClone(model)))

    expect(createModelScene).toHaveBeenCalledTimes(1)
    expect(scene.dispose).not.toHaveBeenCalled()
  })

  it("hides the measures and centres the piece", async () => {
    renderProduct()
    await open()
    const measures = screen.getByRole("button", { name: "viewer.measures" })
    expect(measures).toHaveAttribute("aria-pressed", "true")

    await userEvent.click(measures)
    await userEvent.click(screen.getByRole("button", { name: "viewer.center" }))

    expect(measures).toHaveAttribute("aria-pressed", "false")
    expect(scene.showMeasures).toHaveBeenLastCalledWith(false)
    expect(scene.center).toHaveBeenCalledTimes(1)
  })

  it("goes back to the photos and frees the scene", async () => {
    renderProduct()
    await open()

    await userEvent.click(screen.getByRole("button", { name: "viewer.close" }))

    expect(scene.dispose).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("img", { name: "Ciervo" })).toBeInTheDocument()
  })

  it("frees a scene that arrives after the customer left", async () => {
    let arrive = (_: typeof scene) => {}
    createModelScene.mockReturnValue(
      new Promise((resolve) => {
        arrive = resolve
      }),
    )
    renderProduct()
    await open()
    expect(screen.getByText("viewer.loading")).toBeInTheDocument()
    await vi.waitFor(() => expect(createModelScene).toHaveBeenCalled())

    await userEvent.click(screen.getByRole("button", { name: "viewer.close" }))
    await act(async () => arrive(scene))

    expect(scene.dispose).toHaveBeenCalledTimes(1)
  })

  it("says so when the model cannot be shown", async () => {
    createModelScene.mockRejectedValue(new Error("No WebGL"))
    renderProduct()

    await open()

    expect(await screen.findByRole("alert")).toHaveTextContent("viewer.failed")
    expect(
      screen.getByRole("button", { name: "viewer.close" }),
    ).toBeInTheDocument()
  })

  it("recovers when another version of the model can be shown", async () => {
    createModelScene.mockRejectedValueOnce(new Error("Not found"))
    const { rerender } = renderProduct()
    await open()
    expect(await screen.findByRole("alert")).toBeInTheDocument()

    rerender(page({ ...model, version: "v2" }))

    await vi.waitFor(() => expect(scene.setHeight).toHaveBeenLastCalledWith(15))
    expect(createModelScene).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })
})
