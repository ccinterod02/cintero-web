import { retrieveCart } from "@lib/data/cart"
import { loadVariantCounts } from "@modules/cart/lib/variant-counts"
import { toCartLines, toCartSummary } from "@modules/cart/lib/cart-view"
import { CheckoutContainer } from "@modules/checkout/containers/checkout-container"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { notFound, redirect } from "next/navigation"

type Props = {
  params: Promise<{ countryCode: string }>
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Checkout")

  return { title: t("metaTitle") }
}

export default async function Checkout(props: Props) {
  const { countryCode } = await props.params
  const cart = await retrieveCart()

  if (!cart) {
    return notFound()
  }

  if (!cart.items?.length) {
    redirect(`/${countryCode}/cart`)
  }

  const variantCounts = await loadVariantCounts(cart)

  return (
    <CheckoutContainer
      lines={toCartLines(cart, countryCode, variantCounts)}
      summary={toCartSummary(cart)}
      countryCode={countryCode}
    />
  )
}
