import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { capture, start } from "./browser-client"

const ABORTED =
  "Transition was aborted because of invalid state. Prepaint layout check failed"
const CRAWLERS = [
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) (compatible; GoogleOther)",
  "Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)",
]
const CUSTOMER = "Mozilla/5.0 (Linux; Android 10; K) Chrome/150.0.0.0 Mobile"

describe("browser client", () => {
  const send = vi.fn(async (..._request: unknown[]) => new Response("{}"))

  const reported = async (userAgent: string, message: string) => {
    vi.stubGlobal("navigator", { userAgent })
    capture(new DOMException(message, "InvalidStateError"))
    await new Promise((done) => setTimeout(done, 20))
    return send.mock.calls.length
  }

  beforeEach(() => {
    send.mockClear()
    vi.stubGlobal("fetch", send)
    start("http://abc@localhost/3", "/api/3/envelope")
  })

  afterEach(() => vi.unstubAllGlobals())

  it.each(CRAWLERS)("ignores the page transition aborted by %s", async (ua) => {
    expect(await reported(ua, ABORTED)).toBe(0)
  })

  it("ignores it when the browser puts its name first", async () => {
    expect(await reported(CRAWLERS[0], `InvalidStateError: ${ABORTED}`)).toBe(0)
  })

  it("reports the same error from a customer", async () => {
    expect(await reported(CUSTOMER, ABORTED)).toBe(1)
  })

  it("reports an error that only ends like it", async () => {
    expect(await reported(CRAWLERS[0], `Checkout failed: ${ABORTED}`)).toBe(1)
  })

  it("reports any other error from a crawler", async () => {
    expect(await reported(CRAWLERS[0], "The shop is broken")).toBe(1)
  })
})
