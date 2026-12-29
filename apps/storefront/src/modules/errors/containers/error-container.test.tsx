import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

const reportError = vi.hoisted(() => vi.fn())

vi.mock("../lib/reporting", () => ({ reportError }))
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }))

import { ErrorContainer } from "./error-container"

describe("ErrorContainer", () => {
  it("reports the error and lets the visitor retry", async () => {
    const error = new Error("boom")
    const retry = vi.fn()

    render(<ErrorContainer error={error} retry={retry} />)
    await userEvent.click(screen.getByRole("button", { name: "action" }))

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("title")
    expect(reportError).toHaveBeenCalledWith(error)
    expect(retry).toHaveBeenCalled()
  })

  it("leaves the errors the server already reported", () => {
    reportError.mockReset()
    const error = Object.assign(new Error("boom"), { digest: "123" })

    render(<ErrorContainer error={error} retry={vi.fn()} />)

    expect(reportError).not.toHaveBeenCalled()
  })
})
