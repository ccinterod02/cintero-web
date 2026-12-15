import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Skeleton } from "./skeleton"

describe("Skeleton", () => {
  it("is a pulsing sand block", () => {
    const { container } = render(<Skeleton className="h-4 w-20" />)

    expect(container.firstChild).toHaveClass(
      "animate-pulse",
      "bg-surface-sand",
      "h-4",
      "w-20",
    )
  })

  it("is hidden from assistive technology", () => {
    const { container } = render(<Skeleton />)

    expect(container.firstChild).toHaveAttribute("aria-hidden", "true")
  })
})
