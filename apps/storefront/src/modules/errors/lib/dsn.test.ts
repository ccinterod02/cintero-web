import { describe, expect, it } from "vitest"
import { parseDsn, toBrowserDsn } from "./dsn"

describe("dsn", () => {
  it("sends browser errors to the shop itself", () => {
    expect(
      toBrowserDsn(
        parseDsn("http://abc@cintero3d-glitchtip:8000/3")!,
        "https://3d.cintero.dev",
      ),
    ).toBe("https://abc@3d.cintero.dev/3")
  })

  it.each([undefined, "", "not a url"])("ignores %s", (dsn) => {
    expect(parseDsn(dsn)).toBeUndefined()
  })
})
