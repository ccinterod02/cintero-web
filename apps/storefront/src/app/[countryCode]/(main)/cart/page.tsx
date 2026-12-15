import { retrieveCart } from "@lib/data/cart"
import { CartContainer } from "@modules/cart/containers/cart-container"
import { toCartLines, toCartSummary } from "@modules/cart/lib/cart-view"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ countryCode: string }>
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Cart")

  return { title: t("metaTitle") }
}

export default async function Cart(props: Props) {
  const { countryCode } = await props.params
  const cart = await retrieveCart().catch((error) => {
    console.error(error)
    return notFound()
  })

  return (
    <CartContainer
      lines={toCartLines(cart, countryCode)}
      summary={
        cart
          ? toCartSummary(cart)
          : { subtotal: 0, total: 0, currencyCode: "eur" }
      }
      countryCode={countryCode}
    />
  )
}
