import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ProductPurchaseContainer } from "./product-purchase-container"

const addToCart = vi.hoisted(() => vi.fn())
const notifyCartUpdated = vi.hoisted(() => vi.fn())
const trackEvent = vi.hoisted(() => vi.fn())

vi.mock("@lib/data/cart", () => ({ addToCart }))
vi.mock("@lib/util/cart-events", () => ({ notifyCartUpdated }))
vi.mock("@modules/analytics/lib/analytics", () => ({ trackEvent }))

vi.mock("next-intl", () => ({
  useLocale: () => "es",
  useTranslations: () => (key: string) => key,
}))

const price = (amount: number) => ({
  calculated_amount: amount,
  original_amount: amount,
  currency_code: "eur",
  calculated_price: { price_list_type: "default" },
})

const variant = (
  id: string,
  options: Record<string, string>,
  overrides: Record<string, unknown> = {},
) => ({
  id,
  manage_inventory: false,
  calculated_price: price(24),
  options: Object.entries(options).map(([option_id, value]) => ({
    id: `${option_id}-${value}`,
    option_id,
    value,
  })),
  ...overrides,
})

const product = {
  id: "prod_1",
  title: "Dragón",
  description: "Un dragón para la estantería.",
  options: [
    {
      id: "color",
      title: "Color",
      values: [
        { id: "v1", value: "Negro", metadata: { hex: "#13221D" } },
        { id: "v2", value: "Azul", metadata: { hex: "#2A44D4" } },
      ],
    },
    {
      id: "size",
      title: "Size",
      values: [
        { id: "v3", value: "S" },
        { id: "v4", value: "M" },
      ],
    },
  ],
  variants: [
    variant(
      "var_1",
      { color: "Negro", size: "S" },
      { manage_inventory: true, inventory_quantity: 0 },
    ),
    variant(
      "var_2",
      { color: "Negro", size: "M" },
      { calculated_price: price(30) },
    ),
    variant("var_3", { color: "Azul", size: "S" }),
  ],
} as never

function renderContainer() {
  return render(
    <ProductPurchaseContainer product={product} countryCode="es">
      <p>detalles</p>
    </ProductPurchaseContainer>,
  )
}

describe("ProductPurchaseContainer", () => {
  beforeEach(() => {
    addToCart.mockReset()
    notifyCartUpdated.mockReset()
    trackEvent.mockReset()
  })

  it("preselects the first variant in stock and shows its price", () => {
    renderContainer()

    expect(screen.getByRole("radio", { name: "Negro" })).toBeChecked()
    expect(screen.getByRole("radio", { name: "M" })).toBeChecked()
    expect(screen.getByText(/^30,00\s€$/)).toBeInTheDocument()
  })

  it("updates the price when the selection resolves another variant", async () => {
    renderContainer()

    await userEvent.click(screen.getByRole("radio", { name: "Azul" }))
    await userEvent.click(screen.getByRole("radio", { name: "S" }))

    expect(screen.getByText(/^24,00\s€$/)).toBeInTheDocument()
  })

  it("adds the selected variant and quantity and confirms in place", async () => {
    addToCart.mockResolvedValue(undefined)
    renderContainer()

    await userEvent.click(
      screen.getByRole("button", { name: "increaseQuantity" }),
    )
    await userEvent.click(screen.getByRole("button", { name: "addToCart" }))

    const status = await screen.findByRole("status")
    expect(status).toHaveTextContent("added")
    expect(
      within(status).getByRole("link", { name: "viewCart" }),
    ).toHaveAttribute("href", "/es/cart")
    expect(notifyCartUpdated).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("button", { name: "addToCart" })).toBeEnabled()
    expect(addToCart).toHaveBeenCalledWith({
      variantId: "var_2",
      quantity: 2,
      countryCode: "es",
    })
    expect(trackEvent).toHaveBeenCalledTimes(1)
    expect(trackEvent).toHaveBeenCalledWith("add_to_cart", {
      product: "Dragón",
      quantity: 2,
    })
  })

  it("shows the pending state until the item is added", async () => {
    let finish: () => void = () => {}
    addToCart.mockReturnValue(
      new Promise<void>((resolve) => (finish = resolve)),
    )
    renderContainer()

    await userEvent.click(screen.getByRole("button", { name: "addToCart" }))

    expect(screen.getByRole("button", { name: "adding" })).toBeDisabled()
    expect(screen.queryByRole("link", { name: "viewCart" })).toBeNull()

    finish()
    await waitFor(() =>
      expect(
        screen.getByRole("link", { name: "viewCart" }),
      ).toBeInTheDocument(),
    )
  })

  it("dismisses the confirmation with the keep shopping button", async () => {
    addToCart.mockResolvedValue(undefined)
    renderContainer()

    await userEvent.click(screen.getByRole("button", { name: "addToCart" }))
    await userEvent.click(
      await screen.findByRole("button", { name: "keepShopping" }),
    )

    expect(screen.queryByRole("link", { name: "viewCart" })).toBeNull()
  })

  it("shows an error and stays on the page when adding fails", async () => {
    addToCart.mockRejectedValue(new Error("boom"))
    renderContainer()

    await userEvent.click(screen.getByRole("button", { name: "addToCart" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("addError")
    expect(screen.getByRole("button", { name: "addToCart" })).toBeEnabled()
    expect(screen.queryByRole("link", { name: "viewCart" })).toBeNull()
    expect(notifyCartUpdated).not.toHaveBeenCalled()
    expect(trackEvent).not.toHaveBeenCalled()
  })

  it("disables the button when no variant matches the selection", async () => {
    renderContainer()

    await userEvent.click(screen.getByRole("radio", { name: "Azul" }))

    expect(screen.getByRole("button", { name: "addToCart" })).toBeDisabled()
    expect(screen.getByText("selectionUnavailable")).toBeInTheDocument()
  })

  it("disables the button when the variant is out of stock", async () => {
    renderContainer()

    await userEvent.click(screen.getByRole("radio", { name: "S" }))

    expect(screen.getByRole("button", { name: "addToCart" })).toBeDisabled()
    expect(screen.getByText("outOfStock")).toBeInTheDocument()
  })

  it("tells how payment, printing and delivery work next to the button", () => {
    renderContainer()

    const notes = within(screen.getByRole("list", { name: "notesLabel" }))
    expect(
      notes.getAllByRole("listitem").map((item) => item.textContent),
    ).toEqual(["notes.payment", "notes.leadTime", "notes.delivery"])
  })

  it("renders the children after the purchase controls", () => {
    renderContainer()

    expect(screen.getByText("detalles")).toBeInTheDocument()
  })
})
