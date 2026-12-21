import type { HttpTypes } from "@medusajs/types"

export type CheckoutFormValues = {
  email: string
  name: string
  phone: string
  privacyAccepted: boolean
}

export type CheckoutFormField = "email" | "name" | "phone" | "privacy"

export type CheckoutFormErrors = Partial<
  Record<CheckoutFormField, "required" | "invalid">
>

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/
const PHONE_PATTERN = /^\+?[\d\s().-]+$/
const MIN_PHONE_DIGITS = 9
const COUNTRY_CODE = "es"

const digitCount = (value: string) => value.replace(/\D/g, "").length

export function validateCheckoutForm(
  values: CheckoutFormValues,
): CheckoutFormErrors {
  const errors: CheckoutFormErrors = {}
  const email = values.email.trim()
  const name = values.name.trim()
  const phone = values.phone.trim()

  if (!email) {
    errors.email = "required"
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "invalid"
  }

  if (!name) {
    errors.name = "required"
  }

  if (!phone) {
    errors.phone = "required"
  } else if (
    !PHONE_PATTERN.test(phone) ||
    digitCount(phone) < MIN_PHONE_DIGITS
  ) {
    errors.phone = "invalid"
  }

  if (!values.privacyAccepted) {
    errors.privacy = "required"
  }

  return errors
}

export function splitFullName(fullName: string) {
  const [firstName = "", ...rest] = fullName.trim().split(/\s+/)

  return { firstName, lastName: rest.join(" ") }
}

export function buildCartUpdate(
  values: CheckoutFormValues,
): HttpTypes.StoreUpdateCart {
  const { firstName, lastName } = splitFullName(values.name)
  const address = {
    first_name: firstName,
    last_name: lastName,
    phone: values.phone.trim(),
    country_code: COUNTRY_CODE,
  }

  return {
    email: values.email.trim(),
    shipping_address: address,
    billing_address: address,
  }
}
