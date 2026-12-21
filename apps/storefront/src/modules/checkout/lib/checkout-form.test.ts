import { describe, expect, it } from "vitest"
import {
  buildCartUpdate,
  splitFullName,
  validateCheckoutForm,
} from "./checkout-form"

const valid = {
  email: "ana@example.com",
  name: "Ana García López",
  phone: "612 34 56 78",
  privacyAccepted: true,
}

describe("validateCheckoutForm", () => {
  it("returns no errors for valid values", () => {
    expect(validateCheckoutForm(valid)).toEqual({})
  })

  it("flags every empty required field", () => {
    expect(
      validateCheckoutForm({
        email: " ",
        name: "",
        phone: "",
        privacyAccepted: false,
      }),
    ).toEqual({
      email: "required",
      name: "required",
      phone: "required",
      privacy: "required",
    })
  })

  it("flags a malformed email", () => {
    expect(validateCheckoutForm({ ...valid, email: "ana@" })).toEqual({
      email: "invalid",
    })
  })

  it.each(["ana@example..com", "ana@.example.com", "ana@example.com."])(
    "flags %s, whose domain has an empty label",
    (email) => {
      expect(validateCheckoutForm({ ...valid, email })).toEqual({
        email: "invalid",
      })
    },
  )

  it.each(["ana@mail.example.co.uk", "ana.lopez+pedidos@example.es"])(
    "accepts %s",
    (email) => {
      expect(validateCheckoutForm({ ...valid, email })).toEqual({})
    },
  )

  it("requires at least nine digits in the phone", () => {
    expect(validateCheckoutForm({ ...valid, phone: "6123 4567" })).toEqual({
      phone: "invalid",
    })
    expect(
      validateCheckoutForm({ ...valid, phone: "+34 612 345 678" }),
    ).toEqual({})
  })

  it("rejects a phone with letters", () => {
    expect(validateCheckoutForm({ ...valid, phone: "612345678 abc" })).toEqual({
      phone: "invalid",
    })
  })
})

describe("splitFullName", () => {
  it("uses the first word as first name and the rest as last name", () => {
    expect(splitFullName("Ana García López")).toEqual({
      firstName: "Ana",
      lastName: "García López",
    })
  })

  it("keeps a single word as first name", () => {
    expect(splitFullName("  Ana ")).toEqual({ firstName: "Ana", lastName: "" })
  })

  it("collapses repeated spaces", () => {
    expect(splitFullName("Ana   García")).toEqual({
      firstName: "Ana",
      lastName: "García",
    })
  })
})

describe("buildCartUpdate", () => {
  it("builds the email and identical shipping and billing addresses for Spain", () => {
    const address = {
      first_name: "Ana",
      last_name: "García López",
      phone: "612 34 56 78",
      country_code: "es",
    }

    expect(buildCartUpdate({ ...valid, email: " ana@example.com " })).toEqual({
      email: "ana@example.com",
      shipping_address: address,
      billing_address: address,
    })
  })
})
