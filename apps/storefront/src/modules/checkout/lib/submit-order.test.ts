import { consumeSubmittedOrder } from "@modules/analytics/lib/analytics"
import { redirect } from "next/navigation"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { submitOrder } from "./submit-order"

const calls = vi.hoisted(() => [] as string[])
const updateCart = vi.hoisted(() => vi.fn())
const setShippingMethod = vi.hoisted(() => vi.fn())
const initiatePaymentSession = vi.hoisted(() => vi.fn())
const placeOrder = vi.hoisted(() => vi.fn())
const listCartShippingMethods = vi.hoisted(() => vi.fn())

vi.mock("@lib/data/cart", () => ({
  updateCart,
  setShippingMethod,
  initiatePaymentSession,
  placeOrder,
}))
vi.mock("@lib/data/fulfillment", () => ({ listCartShippingMethods }))

const values = {
  email: "ana@example.com",
  name: "Ana García",
  phone: "612345678",
  privacyAccepted: true,
}

const cart = { id: "cart_1" }

const options = [
  { id: "so_standard", type: { code: "standard" } },
  { id: "so_arranged", type: { code: "arranged_with_customer" } },
]

beforeEach(() => {
  vi.clearAllMocks()
  calls.length = 0
  consumeSubmittedOrder()
  updateCart.mockImplementation(async () => {
    calls.push("updateCart")
    return cart
  })
  listCartShippingMethods.mockImplementation(async () => {
    calls.push("listCartShippingMethods")
    return options
  })
  setShippingMethod.mockImplementation(async () => {
    calls.push("setShippingMethod")
  })
  initiatePaymentSession.mockImplementation(async () => {
    calls.push("initiatePaymentSession")
  })
  placeOrder.mockImplementation(async () => {
    calls.push("placeOrder")
  })
})

describe("submitOrder", () => {
  it("runs the cart steps in order with the expected arguments", async () => {
    await submitOrder(values)

    expect(calls).toEqual([
      "updateCart",
      "listCartShippingMethods",
      "setShippingMethod",
      "initiatePaymentSession",
      "placeOrder",
    ])
    const address = {
      first_name: "Ana",
      last_name: "García",
      phone: "612345678",
      country_code: "es",
    }
    expect(updateCart).toHaveBeenCalledWith({
      email: "ana@example.com",
      shipping_address: address,
      billing_address: address,
    })
    expect(listCartShippingMethods).toHaveBeenCalledWith("cart_1")
    expect(setShippingMethod).toHaveBeenCalledWith({
      cartId: "cart_1",
      shippingMethodId: "so_arranged",
    })
    expect(initiatePaymentSession).toHaveBeenCalledWith(cart, {
      provider_id: "pp_system_default",
    })
    expect(placeOrder).toHaveBeenCalledWith("cart_1")
  })

  it("fails without placing the order when the arranged option is missing", async () => {
    listCartShippingMethods.mockResolvedValue([options[0]])

    await expect(submitOrder(values)).rejects.toThrow()

    expect(setShippingMethod).not.toHaveBeenCalled()
    expect(placeOrder).not.toHaveBeenCalled()
  })

  it("fails when the shipping options cannot be listed", async () => {
    listCartShippingMethods.mockResolvedValue(null)

    await expect(submitOrder(values)).rejects.toThrow()

    expect(placeOrder).not.toHaveBeenCalled()
  })

  it("stops at the first failing step", async () => {
    initiatePaymentSession.mockRejectedValue(new Error("payment failed"))

    await expect(submitOrder(values)).rejects.toThrow("payment failed")

    expect(placeOrder).not.toHaveBeenCalled()
  })

  it("fails when the cart is not completed into an order", async () => {
    placeOrder.mockResolvedValue({ id: "cart_1" })

    await expect(submitOrder(values)).rejects.toThrow()

    expect(consumeSubmittedOrder()).toBe(false)
  })

  it("does not report an order when placing it fails", async () => {
    placeOrder.mockRejectedValue(new Error("boom"))

    await expect(submitOrder(values)).rejects.toThrow("boom")

    expect(consumeSubmittedOrder()).toBe(false)
  })

  it("reports the order when placing it redirects to the confirmation", async () => {
    placeOrder.mockImplementation(async () =>
      redirect("/es/order/order_1/confirmed"),
    )

    await expect(submitOrder(values)).rejects.toThrow("NEXT_REDIRECT")

    expect(consumeSubmittedOrder()).toBe(true)
  })
})
