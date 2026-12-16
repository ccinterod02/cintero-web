import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { CartContainer } from "./cart-container"

const updateLineItem = vi.hoisted(() => vi.fn())
const deleteLineItem = vi.hoisted(() => vi.fn())
const notifyCartUpdated = vi.hoisted(() => vi.fn())
const refresh = vi.hoisted(() => vi.fn())

vi.mock("@lib/data/cart", () => ({ updateLineItem, deleteLineItem }))
vi.mock("@lib/util/cart-events", () => ({ notifyCartUpdated }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }))
vi.mock("next-intl", () => ({
  useLocale: () => "es",
  useTranslations: () => (key: string, values?: { count?: number }) =>
    values?.count === undefined ? key : `${key}:${values.count}`,
}))

const lines = [
  {
    id: "item_1",
    href: "/es/products/dragon",
    title: "Dragón",
    total: 48,
    currencyCode: "eur",
    quantity: 2,
  },
  {
    id: "item_2",
    href: "/es/products/gato",
    title: "Gato",
    total: 20,
    currencyCode: "eur",
    quantity: 1,
  },
]

const summary = { subtotal: 68, total: 68, currencyCode: "eur" }

function renderContainer(items = lines) {
  return render(
    <CartContainer lines={items} summary={summary} countryCode="es" />,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  updateLineItem.mockResolvedValue(undefined)
  deleteLineItem.mockResolvedValue(undefined)
})

describe("CartContainer", () => {
  it("shows the piece count and links to checkout and store", () => {
    renderContainer()

    expect(screen.getByText("pieceCount:3")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "checkout" })).toHaveAttribute(
      "href",
      "/es/checkout",
    )
    expect(
      screen.getByRole("link", { name: "continueShopping" }),
    ).toHaveAttribute("href", "/es/store")
  })

  it("updates the line quantity, notifies the header and refreshes", async () => {
    renderContainer()

    await userEvent.click(
      screen.getAllByRole("button", { name: "increaseQuantity" })[0],
    )

    await waitFor(() =>
      expect(updateLineItem).toHaveBeenCalledWith({
        lineId: "item_1",
        quantity: 3,
      }),
    )
    await waitFor(() => expect(notifyCartUpdated).toHaveBeenCalledTimes(1))
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it("removes a line, notifies the header and refreshes", async () => {
    renderContainer()

    await userEvent.click(screen.getAllByRole("button", { name: "remove" })[1])

    await waitFor(() => expect(deleteLineItem).toHaveBeenCalledWith("item_2"))
    await waitFor(() => expect(notifyCartUpdated).toHaveBeenCalledTimes(1))
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it("disables the line controls while the update runs", async () => {
    let finish: () => void = () => {}
    updateLineItem.mockReturnValue(
      new Promise<void>((resolve) => (finish = resolve)),
    )
    renderContainer()

    await userEvent.click(
      screen.getAllByRole("button", { name: "increaseQuantity" })[0],
    )

    expect(screen.getAllByRole("button", { name: "remove" })[0]).toBeDisabled()
    expect(
      screen.getAllByRole("button", { name: "increaseQuantity" })[0],
    ).toBeDisabled()

    finish()
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: "remove" })[0],
      ).not.toBeDisabled(),
    )
  })

  it("shows an error and does not notify when the update fails", async () => {
    updateLineItem.mockRejectedValue(new Error("boom"))
    renderContainer()

    await userEvent.click(
      screen.getAllByRole("button", { name: "increaseQuantity" })[0],
    )

    expect(await screen.findByRole("alert")).toHaveTextContent("updateError")
    expect(notifyCartUpdated).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
  })

  it("shows the removal error when the removal fails", async () => {
    deleteLineItem.mockRejectedValue(new Error("boom"))
    renderContainer()

    await userEvent.click(screen.getAllByRole("button", { name: "remove" })[0])

    expect(await screen.findByRole("alert")).toHaveTextContent("removeError")
  })

  it("shows the empty state without lines", () => {
    renderContainer([])

    expect(screen.getByText("empty")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "emptyAction" })).toHaveAttribute(
      "href",
      "/es/store",
    )
  })
})

describe("CartContainer discount", () => {
  it("strikes the original line price and shows the discount row", () => {
    const { container } = render(
      <CartContainer
        lines={[{ ...lines[0], originalTotal: 60 }, lines[1]]}
        summary={{ ...summary, discountTotal: 12 }}
        countryCode="es"
      />,
    )

    expect(container.querySelectorAll("s")).toHaveLength(1)
    expect(container.querySelector("s")).toHaveTextContent(/60,00/)
    expect(screen.getByText("discount").parentElement).toHaveTextContent(
      /-12,00/,
    )
  })

  it("shows no discount row without a discount", () => {
    renderContainer()

    expect(screen.queryByText("discount")).toBeNull()
  })
})
