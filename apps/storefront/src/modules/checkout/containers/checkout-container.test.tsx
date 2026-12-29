import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { CheckoutContainer } from "./checkout-container"

const updateCart = vi.hoisted(() => vi.fn())
const setShippingMethod = vi.hoisted(() => vi.fn())
const initiatePaymentSession = vi.hoisted(() => vi.fn())
const placeOrder = vi.hoisted(() => vi.fn())
const markOrderSubmitted = vi.hoisted(() => vi.fn())
const listCartShippingMethods = vi.hoisted(() => vi.fn())

vi.mock("@lib/data/cart", () => ({
  updateCart,
  setShippingMethod,
  initiatePaymentSession,
  placeOrder,
}))
vi.mock("@modules/analytics/lib/analytics", () => ({ markOrderSubmitted }))
vi.mock("@lib/data/fulfillment", () => ({ listCartShippingMethods }))
vi.mock("next-intl", () => ({
  useLocale: () => "es",
  useTranslations: () => (key: string, values?: { count?: number }) =>
    values?.count === undefined ? key : `${key}:${values.count}`,
}))

const lines = [
  {
    id: "item_1",
    href: "/es/products/dragon",
    title: "Dragón",
    optionsLabel: "Negro / M",
    total: 48,
    currencyCode: "eur",
    quantity: 2,
  },
  {
    id: "item_2",
    href: "/es/products/gato",
    title: "Gato",
    total: 20,
    currencyCode: "eur",
    quantity: 1,
  },
]

const summary = { subtotal: 68, total: 68, currencyCode: "eur" }

const submitButton = () => screen.getByRole("button", { name: "submit" })

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("email"), "ana@example.com")
  await user.type(screen.getByLabelText("name"), "Ana García")
  await user.type(screen.getByLabelText("phone"), "612345678")
  await user.click(screen.getByRole("checkbox"))
}

beforeEach(() => {
  vi.clearAllMocks()
  updateCart.mockResolvedValue({ id: "cart_1" })
  listCartShippingMethods.mockResolvedValue([
    { id: "so_arranged", type: { code: "arranged_with_customer" } },
  ])
  setShippingMethod.mockResolvedValue(undefined)
  initiatePaymentSession.mockResolvedValue(undefined)
  placeOrder.mockResolvedValue(undefined)
})

describe("CheckoutContainer discount", () => {
  it("shows the discount row and the struck original price", () => {
    const { container } = render(
      <CheckoutContainer
        lines={[{ ...lines[0], originalTotal: 60 }, lines[1]]}
        summary={{ ...summary, discountTotal: 12 }}
        countryCode="es"
      />,
    )

    expect(container.querySelector("s")).toHaveTextContent(/60,00/)
    expect(screen.getAllByText("discount")[0].parentElement).toHaveTextContent(
      /-12,00/,
    )
  })

  it("shows no discount row without a discount", () => {
    render(
      <CheckoutContainer lines={lines} summary={summary} countryCode="es" />,
    )

    expect(screen.queryByText("discount")).toBeNull()
  })
})

describe("CheckoutContainer", () => {
  it("shows the piece count, the lines and the total", () => {
    render(
      <CheckoutContainer lines={lines} summary={summary} countryCode="es" />,
    )

    expect(screen.getByText("detailsLabel:3")).toBeInTheDocument()
    expect(screen.getAllByText("Dragón").length).toBeGreaterThan(0)
    expect(screen.getAllByText(/68,00/).length).toBeGreaterThan(0)
    expect(screen.getByRole("link", { name: "privacyLink" })).toHaveAttribute(
      "href",
      "/es/privacy",
    )
  })

  it("shows the field errors and calls nothing when the form is empty", async () => {
    const user = userEvent.setup()
    render(
      <CheckoutContainer lines={lines} summary={summary} countryCode="es" />,
    )

    await user.click(submitButton())

    expect(screen.getByLabelText("email")).toHaveAccessibleDescription(
      "errors.email.required",
    )
    expect(screen.getByLabelText("name")).toHaveAccessibleDescription(
      "errors.name.required",
    )
    expect(screen.getByLabelText("phone")).toHaveAccessibleDescription(
      /errors\.phone\.required/,
    )
    expect(screen.getByText("errors.privacy.required")).toBeInTheDocument()
    expect(markOrderSubmitted).not.toHaveBeenCalled()
    expect(updateCart).not.toHaveBeenCalled()
  })

  it("shows the format errors for a bad email and a short phone", async () => {
    const user = userEvent.setup()
    render(
      <CheckoutContainer lines={lines} summary={summary} countryCode="es" />,
    )

    await user.type(screen.getByLabelText("email"), "ana@")
    await user.type(screen.getByLabelText("name"), "Ana")
    await user.type(screen.getByLabelText("phone"), "12345")
    await user.click(screen.getByRole("checkbox"))
    await user.click(submitButton())

    expect(screen.getByLabelText("email")).toHaveAccessibleDescription(
      "errors.email.invalid",
    )
    expect(screen.getByLabelText("phone")).toHaveAccessibleDescription(
      /errors\.phone\.invalid/,
    )
    expect(updateCart).not.toHaveBeenCalled()
  })

  it("places the order through the cart functions in order", async () => {
    const user = userEvent.setup()
    render(
      <CheckoutContainer lines={lines} summary={summary} countryCode="es" />,
    )

    await fillValidForm(user)
    await user.click(submitButton())

    await waitFor(() => expect(placeOrder).toHaveBeenCalledWith("cart_1"))
    expect(markOrderSubmitted).toHaveBeenCalledTimes(1)
    expect(updateCart).toHaveBeenCalledWith(
      expect.objectContaining({ email: "ana@example.com" }),
    )
    expect(setShippingMethod).toHaveBeenCalledWith({
      cartId: "cart_1",
      shippingMethodId: "so_arranged",
    })
    expect(initiatePaymentSession).toHaveBeenCalledWith(
      { id: "cart_1" },
      { provider_id: "pp_system_default" },
    )
    expect(updateCart.mock.invocationCallOrder[0]).toBeLessThan(
      setShippingMethod.mock.invocationCallOrder[0],
    )
    expect(setShippingMethod.mock.invocationCallOrder[0]).toBeLessThan(
      initiatePaymentSession.mock.invocationCallOrder[0],
    )
    expect(initiatePaymentSession.mock.invocationCallOrder[0]).toBeLessThan(
      placeOrder.mock.invocationCallOrder[0],
    )
  })

  it("disables the submit button while the order is being placed", async () => {
    const user = userEvent.setup()
    let release: () => void = () => {}
    updateCart.mockReturnValue(
      new Promise((resolve) => {
        release = () => resolve({ id: "cart_1" })
      }),
    )
    render(
      <CheckoutContainer lines={lines} summary={summary} countryCode="es" />,
    )

    await fillValidForm(user)
    await user.click(submitButton())

    expect(submitButton()).toBeDisabled()
    release()
    await waitFor(() => expect(placeOrder).toHaveBeenCalled())
  })

  it("shows the general error and re-enables the button when a step fails", async () => {
    const user = userEvent.setup()
    initiatePaymentSession.mockRejectedValue(new Error("boom"))
    render(
      <CheckoutContainer lines={lines} summary={summary} countryCode="es" />,
    )

    await fillValidForm(user)
    await user.click(submitButton())

    expect(await screen.findByRole("alert")).toHaveTextContent("submitError")
    expect(submitButton()).toBeEnabled()
    expect(placeOrder).not.toHaveBeenCalled()
    expect(markOrderSubmitted).not.toHaveBeenCalled()
  })
})
