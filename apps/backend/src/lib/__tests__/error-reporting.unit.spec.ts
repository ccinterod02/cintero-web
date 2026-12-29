const mockInit = jest.fn()
const mockCapture = jest.fn()

jest.mock("@sentry/node", () => ({
  init: mockInit,
  captureException: mockCapture,
  linkedErrorsIntegration: jest.fn(),
}))

const load = () => {
  let loaded!: typeof import("../error-reporting")
  jest.isolateModules(() => {
    loaded = require("../error-reporting")
  })
  return loaded
}

describe("error reporting", () => {
  const env = process.env

  beforeEach(() => {
    jest.clearAllMocks()
    process.env = { ...env, GLITCHTIP_DSN: "http://abc@glitchtip:8000/3" }
  })

  afterEach(() => {
    process.env = env
  })

  it("connects once and names where each error happened", () => {
    const { reportError } = load()
    const error = new Error("boom")

    reportError(error, "GET /store/products")
    reportError(error, "order alert")

    expect(mockInit).toHaveBeenCalledTimes(1)
    expect(mockCapture).toHaveBeenNthCalledWith(1, error, {
      tags: { app: "medusa", place: "GET /store/products" },
    })
  })

  it("does nothing without a project", () => {
    process.env.GLITCHTIP_DSN = ""
    load().reportError(new Error("boom"), "x")

    expect(mockInit).not.toHaveBeenCalled()
    expect(mockCapture).not.toHaveBeenCalled()
  })

  it("hides emails and ids before sending", () => {
    load().reportError(new Error("boom"), "x")
    const { beforeSend } = mockInit.mock.calls[0][0]

    expect(
      beforeSend({
        server_name: "host",
        exception: { values: [{ value: "ana@example.com has cart_01ABC" }] },
      }),
    ).toEqual({ exception: { values: [{ value: "[email] has [id]" }] } })
  })

  it.each([
    [
      `insert into "order_address" ("first_name", "phone") values ('Ana - Gil', '600111222') - null value in column "city" violates not-null constraint`,
      `null value in column "city" violates not-null constraint`,
    ],
    [
      `select "p0"."id" from "product" where "p0"."id" = 'Ana' - invalid input syntax for type uuid: "Ana"`,
      "invalid input syntax for type uuid: [value]",
    ],
    [
      `select count(*) from "order_address" where "city" = 'Ana' - timeout`,
      "timeout",
    ],
    [
      `select distinct "city" from "order_address" where "city" = 'Ana' - timeout`,
      "timeout",
    ],
    [`update "order_address" set "city" = 'Ana' - timeout`, "timeout"],
  ])("never sends the query of a database error", (value, expected) => {
    load().reportError(new Error("boom"), "x")
    const { beforeSend } = mockInit.mock.calls[0][0]

    expect(beforeSend({ exception: { values: [{ value }] } })).toEqual({
      exception: { values: [{ value: expected }] },
    })
  })

  it("sends only the fields it knows to be safe", () => {
    load().reportError(new Error("boom"), "x")
    const { beforeSend } = mockInit.mock.calls[0][0]

    expect(
      beforeSend({
        event_id: "1",
        extra: { __serialized__: { message: "ana@example.com" } },
        breadcrumbs: [{ message: "ana@example.com" }],
        exception: {
          values: [
            {
              value: `Error: insert into "customer" ("phone") values ('600111222')`,
            },
            { value: "pay_col_01ABC of ana%40example.com, 600 111 222" },
          ],
        },
      }),
    ).toEqual({
      event_id: "1",
      exception: {
        values: [
          { value: "[query]" },
          { value: "pay_[id] of [email], [number]" },
        ],
      },
    })
  })

  it("turns the plain objects workflows throw into errors", () => {
    load().reportError(
      {
        name: "WorkflowError",
        message: "boom",
        stack: "at x",
        email: "a@b.es",
      },
      "x",
    )
    const sent = mockCapture.mock.calls[0][0]

    expect(sent).toBeInstanceOf(Error)
    expect(sent).toMatchObject({
      name: "WorkflowError",
      message: "boom",
      stack: "at x",
    })
    expect(sent).not.toHaveProperty("email")
  })
})
