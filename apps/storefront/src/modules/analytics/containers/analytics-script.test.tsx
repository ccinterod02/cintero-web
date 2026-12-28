import { render } from "@testing-library/react"
import type { ComponentProps } from "react"
import { describe, expect, it, vi } from "vitest"
import { hideOrderIds } from "../lib/analytics"
import { AnalyticsScript } from "./analytics-script"

vi.mock("next/script", () => ({
  default: (props: ComponentProps<"script">) => (
    <div data-testid="script" {...(props as ComponentProps<"div">)} />
  ),
}))

describe("AnalyticsScript", () => {
  it("loads the tracker from the shop with the website id", () => {
    const { getByTestId } = render(<AnalyticsScript websiteId="site-1" />)

    expect(getByTestId("script")).toHaveAttribute("src", "/script.js")
    expect(getByTestId("script")).toHaveAttribute("data-website-id", "site-1")
  })

  it("hides the order ids through the hook the tracker calls", () => {
    const { getByTestId } = render(<AnalyticsScript websiteId="site-1" />)
    const hook = getByTestId("script").getAttribute("data-before-send")!

    expect((window as unknown as Record<string, unknown>)[hook]).toBe(
      hideOrderIds,
    )
  })
})
