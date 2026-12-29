import { afterEach, describe, expect, it, vi } from "vitest"
import {
  consumeSubmittedOrder,
  hideOrderIds,
  markOrderSubmitted,
  sendPendingEvents,
  trackEvent,
} from "./analytics"

afterEach(() => {
  window.umami = { track: vi.fn() }
  sendPendingEvents()
  delete window.umami
})

describe("trackEvent", () => {
  it("sends the event and its data to the tracker", () => {
    const track = vi.fn()
    window.umami = { track }

    trackEvent("add_to_cart", { product: "Dragón", quantity: 2 })

    expect(track).toHaveBeenCalledWith("add_to_cart", {
      product: "Dragón",
      quantity: 2,
    })
  })

  it("does nothing when the tracker is missing or blocked", () => {
    expect(() => trackEvent("add_to_cart", {})).not.toThrow()
  })

  it("sends the events that happened before the tracker loaded, once", () => {
    const track = vi.fn()
    trackEvent("add_to_cart", { quantity: 1 })
    trackEvent("place_order", { revenue: 58 })
    window.umami = { track }

    sendPendingEvents()
    sendPendingEvents()

    expect(track.mock.calls).toEqual([
      ["add_to_cart", { quantity: 1 }],
      ["place_order", { revenue: 58 }],
    ])
  })

  it("keeps the shop working when the tracker throws", () => {
    window.umami = {
      track: () => {
        throw new Error("boom")
      },
    }

    expect(() => trackEvent("add_to_cart", {})).not.toThrow()
  })
})

describe("hideOrderIds", () => {
  it("removes the order id from the page and the referrer", () => {
    expect(
      hideOrderIds("event", {
        url: "/es/order/order_01ABC/confirmed?utm_source=x",
        referrer: "https://3d.cintero.dev/es/order/order_01ABC/confirmed",
        title: "Pedido recibido",
      }),
    ).toEqual({
      url: "/es/order/id/confirmed?utm_source=x",
      referrer: "https://3d.cintero.dev/es/order/id/confirmed",
      title: "Pedido recibido",
    })
  })

  it("leaves the other pages untouched", () => {
    const payload = { url: "/es/products/dragon", referrer: "" }

    expect(hideOrderIds("event", payload)).toEqual(payload)
  })
})

describe("submitted order", () => {
  it("is consumed only once", () => {
    expect(consumeSubmittedOrder()).toBe(false)

    markOrderSubmitted()

    expect(consumeSubmittedOrder()).toBe(true)
    expect(consumeSubmittedOrder()).toBe(false)
  })
})
