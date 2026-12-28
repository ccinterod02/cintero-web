import { render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { markOrderSubmitted } from "../lib/analytics"
import { OrderPlacedTracker } from "./order-placed-tracker"

const track = vi.fn()

beforeEach(() => {
  track.mockReset()
  window.umami = { track }
})

afterEach(() => {
  delete window.umami
})

describe("OrderPlacedTracker", () => {
  it("tracks a just submitted order once with its revenue", () => {
    markOrderSubmitted()

    render(<OrderPlacedTracker total={58} currencyCode="eur" />)
    render(<OrderPlacedTracker total={58} currencyCode="eur" />)

    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith("place_order", {
      revenue: 58,
      currency: "EUR",
    })
  })

  it("does not track an order page opened later", () => {
    render(<OrderPlacedTracker total={58} currencyCode="eur" />)

    expect(track).not.toHaveBeenCalled()
  })
})
