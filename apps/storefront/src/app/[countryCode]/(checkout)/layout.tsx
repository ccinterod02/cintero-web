import { CheckoutHeader } from "@components/molecules/checkout-header"
import { getTranslations } from "next-intl/server"

type Props = {
  children: React.ReactNode
  params: Promise<{ countryCode: string }>
}

export default async function CheckoutLayout({ children, params }: Props) {
  const { countryCode } = await params
  const t = await getTranslations("Checkout")

  return (
    <div className="min-h-screen" data-testid="checkout-container">
      <CheckoutHeader
        backLink={{ label: t("backToCart"), href: `/${countryCode}/cart` }}
        home={{ label: t("home"), href: `/${countryCode}` }}
      />
      {children}
    </div>
  )
}
