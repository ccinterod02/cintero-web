import { describe, expect, it } from "vitest"
import { cleanEvent } from "./clean-event"

describe("cleanEvent", () => {
  it("removes order ids, emails, queries, cookies and the user", () => {
    const cleaned = cleanEvent({
      message: "ana@example.com could not open order_01ABC",
      user: { ip_address: "203.0.113.7" },
      server_name: "host",
      request: {
        url: "https://3d.cintero.dev/es/order/order_01ABC/confirmed?token=x",
        query_string: "token=x",
        cookies: { _medusa_jwt: "x" },
        data: { email: "ana@example.com" },
        headers: {
          "User-Agent": "Firefox",
          Referer: "https://3d.cintero.dev/es/checkout?cart=cart_01ABC",
          Cookie: "_medusa_jwt=x",
        },
      },
      exception: {
        values: [
          { type: "Error", value: "cart_01ABC of ana@example.com failed" },
        ],
      },
    })

    expect(cleaned).toEqual({
      message: "[email] could not open [id]",
      request: {
        url: "https://3d.cintero.dev/es/order/[id]/confirmed",
        headers: {
          "User-Agent": "Firefox",
          Referer: "https://3d.cintero.dev/es/checkout",
        },
      },
      exception: {
        values: [{ type: "Error", value: "[id] of [email] failed" }],
      },
    })
  })

  it("keeps an event that has nothing to hide", () => {
    expect(cleanEvent({ tags: { app: "web" } })).toEqual({
      tags: { app: "web" },
    })
  })

  it("drops free data and cleans the page address in the stack", () => {
    expect(
      cleanEvent({
        event_id: "1",
        extra: { __serialized__: { email: "ana@example.com" } },
        breadcrumbs: [{ message: "ana@example.com" }],
        transaction: "/es/order/order_01ABC",
        exception: {
          values: [
            {
              value: "call 600 111 222",
              stacktrace: {
                frames: [{ filename: "/es/order/order_01ABC?t=1", lineno: 3 }],
              },
            },
          ],
        },
      }),
    ).toEqual({
      event_id: "1",
      exception: {
        values: [
          {
            value: "call [number]",
            stacktrace: {
              frames: [{ filename: "/es/order/[id]", lineno: 3 }],
            },
          },
        ],
      },
    })
  })
})
