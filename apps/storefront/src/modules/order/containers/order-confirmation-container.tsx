import { OrderConfirmation } from "@components/organisms/order-confirmation"
import { OrderPlacedTracker } from "@modules/analytics/containers/order-placed-tracker"
import type { OrderConfirmationData } from "@modules/order/lib/order-confirmation"
import { getLocale, getTranslations } from "next-intl/server"

type OrderConfirmationContainerProps = {
  data: OrderConfirmationData
  countryCode: string
}

export async function OrderConfirmationContainer({
  data,
  countryCode,
}: OrderConfirmationContainerProps) {
  const t = await getTranslations("Order")
  const locale = await getLocale()
  const price = (amount: number) => ({
    amount,
    currencyCode: data.currencyCode,
    locale,
  })

  return (
    <>
      <OrderPlacedTracker total={data.total} currencyCode={data.currencyCode} />
      <OrderConfirmation
        titleStart={t("titleStart")}
        titleAccent={t("titleAccent")}
        orderNumber={{
          label: t("orderNumber"),
          value: `#${data.displayId}`,
        }}
        message={t("message")}
        stepsLabel={t("stepsLabel")}
        steps={[
          {
            title: t("steps.received.title"),
            description: t("steps.received.description"),
          },
          {
            title: t("steps.contact.title"),
            description: t("steps.contact.description"),
          },
          {
            title: t("steps.print.title"),
            description: t("steps.print.description"),
          },
        ]}
        summary={{
          title: t("summaryTitle"),
          lines: data.lines.map((line) => ({
            id: line.id,
            title: line.title,
            optionsLabel: line.optionsLabel,
            quantityLabel: t("quantityUnits", { count: line.quantity }),
            price: {
              ...price(line.total),
              original:
                line.originalTotal === undefined
                  ? undefined
                  : { amount: line.originalTotal, label: t("before") },
            },
          })),
          discount: data.discountTotal
            ? { label: t("discount"), amount: price(-data.discountTotal) }
            : undefined,
          totalLabel: t("total"),
          total: price(data.total),
        }}
        action={{ label: t("action"), href: `/${countryCode}/store` }}
      />
    </>
  )
}
