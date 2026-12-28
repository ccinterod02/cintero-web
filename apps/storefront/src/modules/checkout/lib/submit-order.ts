import {
  initiatePaymentSession,
  placeOrder,
  setShippingMethod,
  updateCart,
} from "@lib/data/cart"
import { listCartShippingMethods } from "@lib/data/fulfillment"
import {
  consumeSubmittedOrder,
  markOrderSubmitted,
} from "@modules/analytics/lib/analytics"
import { unstable_rethrow } from "next/navigation"
import { buildCartUpdate, type CheckoutFormValues } from "./checkout-form"

const ARRANGED_OPTION_CODE = "arranged_with_customer"
const PAYMENT_PROVIDER_ID = "pp_system_default"

export async function submitOrder(values: CheckoutFormValues) {
  const cart = await updateCart(buildCartUpdate(values))

  const options = await listCartShippingMethods(cart.id)
  const arranged = options?.find(
    (option) => option.type?.code === ARRANGED_OPTION_CODE,
  )
  if (!arranged) {
    throw new Error("The arranged delivery option is not available")
  }

  await setShippingMethod({ cartId: cart.id, shippingMethodId: arranged.id })
  await initiatePaymentSession(cart, { provider_id: PAYMENT_PROVIDER_ID })

  markOrderSubmitted()
  try {
    if (await placeOrder(cart.id)) {
      throw new Error("The order was not placed")
    }
  } catch (error) {
    unstable_rethrow(error)
    consumeSubmittedOrder()
    throw error
  }
}
