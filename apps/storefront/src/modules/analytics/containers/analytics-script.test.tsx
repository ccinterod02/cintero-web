import { render } from "@testing-library/react"
import type { ComponentProps } from "react"
import { describe, expect, it, vi } from "vitest"
import { hideOrderIds, trackEvent } from "../lib/analytics"
import { AnalyticsScript } from "./analytics-script"

vi.mock("next/script", () => ({
  default: ({
    onReady,
    ...props
  }: ComponentProps<"script"> & { onReady?: () => void }) => (
    <div
      data-testid="script"
      onClick={onReady}
      {...(props as ComponentProps<"div">)}
    />
  ),
}))

describe("AnalyticsScript", () => {
  it("loads the tracker from the shop with the website id", () => {
    const { getByTestId } = render(<AnalyticsScript websiteId="site-1" />)

    expect(getByTestId("script")).toHaveAttribute("src", "/script.js")
    expect(getByTestId("script")).toHaveAttribute("data-website-id", "site-1")
  })

  it("sends the waiting events when the tracker is ready", () => {
    const track = vi.fn()
    const { getByTestId } = render(<AnalyticsScript websiteId="site-1" />)
    trackEvent("place_order", { revenue: 58 })
    window.umami = { track }

    getByTestId("script").click()

    expect(track).toHaveBeenCalledWith("place_order", { revenue: 58 })
    delete window.umami
  })

  it("hides the order ids through the hook the tracker calls", () => {
    const { getByTestId } = render(<AnalyticsScript websiteId="site-1" />)
    const hook = getByTestId("script").getAttribute("data-before-send")!

    expect((window as unknown as Record<string, unknown>)[hook]).toBe(
      hideOrderIds,
    )
  })
})
