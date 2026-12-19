import { formatOrderAlert } from "../order-alert"

const order = {
  id: "order_01ABC",
  display_id: 42,
  currency_code: "eur",
  total: 59.9,
  email: "jane.doe@example.com",
  shipping_address: {
    first_name: "Jane",
    last_name: "Doe",
    address_1: "Calle Mayor 1",
    phone: "+34600111222",
  },
  items: [
    { title: "Dragon figure", quantity: 2 },
    { title: "Phone stand", quantity: 1 },
  ],
}

describe("formatOrderAlert", () => {
  it("includes the display number, items and total", () => {
    const text = formatOrderAlert(order)
    expect(text).toContain("#42")
    expect(text).toContain("2 x Dragon figure")
    expect(text).toContain("1 x Phone stand")
    expect(text).toMatch(/59,90\s?€/)
  })

  it("omits the admin link when no admin url is given", () => {
    expect(formatOrderAlert(order)).not.toContain("http")
  })

  it("adds the admin link when an admin url is given", () => {
    const text = formatOrderAlert(order, "https://api-3d.cintero.dev/app/")
    expect(text).toContain("https://api-3d.cintero.dev/app/orders/order_01ABC")
  })

  it("joins the admin link with one slash however many the url ends with", () => {
    const text = formatOrderAlert(order, "https://api-3d.cintero.dev/app///")
    expect(text).toContain("https://api-3d.cintero.dev/app/orders/order_01ABC")
  })

  it("keeps an admin url without trailing slashes as it is", () => {
    const text = formatOrderAlert(order, "https://api-3d.cintero.dev/app")
    expect(text).toContain("https://api-3d.cintero.dev/app/orders/order_01ABC")
  })

  it("never includes personal data", () => {
    const text = formatOrderAlert(order)
    for (const secret of [
      "jane.doe@example.com",
      "Jane",
      "Doe",
      "Calle Mayor",
      "+34600111222",
    ]) {
      expect(text).not.toContain(secret)
    }
  })
})
