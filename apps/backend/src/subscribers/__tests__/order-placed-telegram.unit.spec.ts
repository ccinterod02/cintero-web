jest.mock("../../lib/error-reporting", () => ({ reportError: jest.fn() }))

import { reportError } from "../../lib/error-reporting"
import orderPlacedTelegram, { config } from "../order-placed-telegram"

const order = {
  id: "order_01ABC",
  display_id: 7,
  currency_code: "eur",
  total: 10,
  email: "jane.doe@example.com",
  items: [{ title: "Dragon figure", quantity: 1 }],
}

const buildContainer = () => {
  const logger = { warn: jest.fn(), error: jest.fn() }
  const query = { graph: jest.fn().mockResolvedValue({ data: [order] }) }
  const container = {
    resolve: (key: string) => (key === "logger" ? logger : query),
  }
  return { container: container as any, logger, query }
}

describe("order placed telegram subscriber", () => {
  const env = process.env
  let fetchSpy: jest.SpyInstance

  beforeEach(() => {
    jest.mocked(reportError).mockClear()
    process.env = {
      ...env,
      TELEGRAM_BOT_TOKEN: "123:abc",
      TELEGRAM_CHAT_ID: "999",
    }
    delete process.env.MEDUSA_ADMIN_URL
    fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue({ ok: true, status: 200 } as Response)
  })

  afterEach(() => {
    process.env = env
    fetchSpy.mockRestore()
  })

  it("listens to order.placed", () => {
    expect(config.event).toBe("order.placed")
  })

  it("sends one formatted message", async () => {
    const { container, query } = buildContainer()
    await orderPlacedTelegram({
      event: { data: { id: "order_01ABC" } },
      container,
    } as any)
    expect(query.graph).toHaveBeenCalledWith(
      expect.objectContaining({
        entity: "order",
        filters: { id: "order_01ABC" },
      }),
    )
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const [url, init] = fetchSpy.mock.calls[0]
    expect(url).toBe("https://api.telegram.org/bot123:abc/sendMessage")
    const body = JSON.parse((init as RequestInit).body as string)
    expect(body.chat_id).toBe("999")
    expect(body.text).toContain("#7")
    expect(body.text).toContain("1 x Dragon figure")
    expect(body.text).not.toContain("jane.doe@example.com")
  })

  it("skips with one warning when unconfigured", async () => {
    delete process.env.TELEGRAM_BOT_TOKEN
    const { container, logger } = buildContainer()
    await orderPlacedTelegram({
      event: { data: { id: "order_01ABC" } },
      container,
    } as any)
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(logger.warn).toHaveBeenCalledTimes(1)
  })

  it("logs an error and does not throw when sending fails", async () => {
    fetchSpy.mockRejectedValue(new Error("network down"))
    const { container, logger } = buildContainer()
    await expect(
      orderPlacedTelegram({
        event: { data: { id: "order_01ABC" } },
        container,
      } as any),
    ).resolves.toBeUndefined()
    expect(logger.error).toHaveBeenCalledTimes(1)
    expect(logger.error.mock.calls[0][0]).toContain("order_01ABC")
  })

  it("reports an alert that could not be sent", async () => {
    fetchSpy.mockResolvedValue({ ok: false, status: 500 } as Response)
    await orderPlacedTelegram({
      event: { data: { id: "order_01ABC" } },
      container: buildContainer().container,
    } as any)

    expect(reportError).toHaveBeenCalledTimes(1)
    expect(reportError).toHaveBeenCalledWith(
      expect.any(Error),
      "Telegram order alert",
    )
  })
})
