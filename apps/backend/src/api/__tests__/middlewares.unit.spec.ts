jest.mock("../../lib/error-reporting", () => ({ reportError: jest.fn() }))

import type { MedusaErrorHandlerFunction } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { reportError } from "../../lib/error-reporting"
import middlewares from "../middlewares"

const mockReport = reportError as jest.Mock
const respond = middlewares.errorHandler as MedusaErrorHandlerFunction

const handle = (error: unknown) => {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() }
  const logger = { error: jest.fn(), info: jest.fn(), warn: jest.fn() }
  respond(
    error as never,
    {
      method: "GET",
      path: "/store/orders/order_01ABC",
      route: { path: "/store/orders/:id" },
      scope: { resolve: () => logger },
    } as never,
    res as never,
    jest.fn(),
  )
  return res.status.mock.calls[0][0]
}

describe("api error handler", () => {
  beforeEach(() => mockReport.mockReset())

  it("reports internal errors and keeps Medusa's answer", () => {
    const error = new Error("boom")

    expect(handle(error)).toBe(500)
    expect(mockReport).toHaveBeenCalledWith(error, "GET /store/orders/:id")
  })

  it("does not report a mistake in the request", () => {
    expect(handle(new MedusaError(MedusaError.Types.NOT_FOUND, "no"))).toBe(404)
    expect(mockReport).not.toHaveBeenCalled()
  })
})
