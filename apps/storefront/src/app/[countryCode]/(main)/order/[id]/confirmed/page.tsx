import { retrieveOrder } from "@lib/data/orders"
import { OrderConfirmationContainer } from "@modules/order/containers/order-confirmation-container"
import { toOrderConfirmation } from "@modules/order/lib/order-confirmation"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ countryCode: string; id: string }>
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Order")

  return { title: t("metaTitle") }
}

export default async function OrderConfirmedPage(props: Props) {
  const { countryCode, id } = await props.params
  const order = await retrieveOrder(id).catch(() => null)

  if (!order) {
    return notFound()
  }

  return (
    <OrderConfirmationContainer
      data={toOrderConfirmation(order, countryCode)}
      countryCode={countryCode}
    />
  )
}
