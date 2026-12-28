"use client"

import { CheckoutView } from "@components/organisms/checkout-view"
import { markOrderSubmitted } from "@modules/analytics/lib/analytics"
import {
  validateCheckoutForm,
  type CheckoutFormErrors,
  type CheckoutFormField,
  type CheckoutFormValues,
} from "@modules/checkout/lib/checkout-form"
import { submitOrder } from "@modules/checkout/lib/submit-order"
import type { CartLineData, CartSummaryData } from "@modules/cart/lib/cart-view"
import { useLocale, useTranslations } from "next-intl"
import { useState, type FormEvent } from "react"

type CheckoutContainerProps = {
  lines: CartLineData[]
  summary: CartSummaryData
  countryCode: string
}

const emptyValues: CheckoutFormValues = {
  email: "",
  name: "",
  phone: "",
  privacyAccepted: false,
}

export function CheckoutContainer({
  lines,
  summary,
  countryCode,
}: CheckoutContainerProps) {
  const t = useTranslations("Checkout")
  const locale = useLocale()
  const [values, setValues] = useState(emptyValues)
  const [errors, setErrors] = useState<CheckoutFormErrors>({})
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  const pieces = lines.reduce((sum, line) => sum + line.quantity, 0)
  const price = (amount: number, currencyCode = summary.currencyCode) => ({
    amount,
    currencyCode,
    locale,
  })
  const errorFor = (field: CheckoutFormField) => {
    const code = errors[field]

    return code ? t(`errors.${field}.${code}`) : undefined
  }
  const field = (name: "email" | "name" | "phone") => ({
    label: t(name),
    value: values[name],
    onChange: (value: string) =>
      setValues((current) => ({ ...current, [name]: value })),
    error: errorFor(name),
  })

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) {
      return
    }

    const nextErrors = validateCheckoutForm(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) {
      return
    }

    setPending(true)
    setFailed(false)
    markOrderSubmitted()
    try {
      await submitOrder(values)
    } catch {
      setFailed(true)
      setPending(false)
    }
  }

  return (
    <CheckoutView
      titleStart={t("titleStart")}
      titleAccent={t("titleAccent")}
      summary={{
        title: t("summaryTitle"),
        detailsLabel: t("detailsLabel", { count: pieces }),
        lines: lines.map((line) => ({
          id: line.id,
          title: line.title,
          image: line.image,
          optionsLabel: line.optionsLabel,
          quantityLabel: t("quantityUnits", { count: line.quantity }),
          price: {
            ...price(line.total, line.currencyCode),
            original:
              line.originalTotal === undefined
                ? undefined
                : { amount: line.originalTotal, label: t("before") },
          },
        })),
        discount: summary.discountTotal
          ? { label: t("discount"), amount: price(-summary.discountTotal) }
          : undefined,
        totalLabel: t("total"),
        total: price(summary.total),
      }}
      form={{
        legend: t("legend"),
        fields: {
          email: { ...field("email"), placeholder: t("emailPlaceholder") },
          name: field("name"),
          phone: { ...field("phone"), hint: t("phoneHint") },
        },
        note: t("note"),
        privacy: {
          checked: values.privacyAccepted,
          onChange: (privacyAccepted) =>
            setValues((current) => ({ ...current, privacyAccepted })),
          labelStart: t("privacyStart"),
          linkLabel: t("privacyLink"),
          href: `/${countryCode}/privacy`,
          labelEnd: t("privacyEnd"),
          error: errorFor("privacy"),
        },
        submit: { label: t("submit"), pending },
        errorMessage: failed ? t("submitError") : undefined,
        onSubmit,
      }}
    />
  )
}
