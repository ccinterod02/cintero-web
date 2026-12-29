import { render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { getCollectionByHandle, listProducts } = vi.hoisted(() => ({
  getCollectionByHandle: vi.fn(),
  listProducts: vi.fn(),
}))

vi.mock("@lib/data/collections", () => ({ getCollectionByHandle }))
vi.mock("@lib/data/products", () => ({ listProducts }))
vi.mock("@lib/data/categories", () => ({ listCategories: async () => [] }))
vi.mock("next-intl/server", () => ({
  getLocale: async () => "es",
  getTranslations: async () => (key: string) => key,
}))

import { HomeContainer } from "./home-container"

const product = (handle: string) => ({
  id: handle,
  title: handle,
  handle,
  thumbnail: `http://localhost:9000/${handle}.png`,
})

const serve = (featured: string[]) =>
  listProducts.mockImplementation(
    async ({ queryParams }: { queryParams: { collection_id?: string[] } }) => ({
      response: {
        products: (queryParams.collection_id
          ? featured
          : ["estrella", "portauvas"]
        ).map(product),
      },
    }),
  )

const renderHome = async () =>
  render(await HomeContainer({ countryCode: "es" }))

const heroLink = () =>
  within(document.querySelector<HTMLElement>("[data-picture-slot]")!).getByRole(
    "link",
  )

const cardLinks = (title: string) =>
  within(
    screen.getByRole("heading", { level: 2, name: title }).closest("section")!,
  )
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"))
    .filter((href) => href?.includes("/products/"))

describe("HomeContainer", () => {
  beforeEach(() => {
    getCollectionByHandle.mockResolvedValue({ id: "col_1", metadata: null })
    serve(["reno", "marco", "jarron"])
  })

  it("shows the pieces of the portada collection", async () => {
    await renderHome()

    expect(getCollectionByHandle).toHaveBeenCalledWith("portada")
    expect(heroLink()).toHaveAttribute("href", "/es/products/reno")
    expect(cardLinks("featuredTitle")).toEqual([
      "/es/products/marco",
      "/es/products/jarron",
    ])
    expect(screen.queryByText("newsTitle")).not.toBeInTheDocument()
  })

  it("opens with the piece the collection names as the main one", async () => {
    getCollectionByHandle.mockResolvedValue({
      id: "col_1",
      metadata: { principal: "marco" },
    })

    await renderHome()

    expect(heroLink()).toHaveAttribute("href", "/es/products/marco")
    expect(cardLinks("featuredTitle")).toEqual([
      "/es/products/reno",
      "/es/products/jarron",
    ])
  })

  it("opens with the main piece when it is not among the newest of a large collection", async () => {
    getCollectionByHandle.mockResolvedValue({
      id: "col_1",
      metadata: { principal: "antiguo" },
    })
    listProducts.mockImplementation(
      async ({
        queryParams,
      }: {
        queryParams: { collection_id?: string[]; handle?: string }
      }) => ({
        response: {
          products: (queryParams.collection_id?.[0] !== "col_1"
            ? ["estrella"]
            : queryParams.handle
              ? [queryParams.handle]
              : ["reno", "marco"]
          ).map(product),
        },
      }),
    )

    await renderHome()

    expect(heroLink()).toHaveAttribute("href", "/es/products/antiguo")
    expect(cardLinks("featuredTitle")).toEqual([
      "/es/products/reno",
      "/es/products/marco",
    ])
  })

  it("keeps the newest pieces below when the collection has a single one", async () => {
    serve(["reno"])

    await renderHome()

    expect(heroLink()).toHaveAttribute("href", "/es/products/reno")
    expect(cardLinks("newsTitle")).toEqual([
      "/es/products/estrella",
      "/es/products/portauvas",
    ])
  })

  it.each([
    ["does not exist", undefined],
    ["is empty", { id: "col_1", metadata: null }],
  ])(
    "shows the newest pieces when the collection %s",
    async (_case, collection) => {
      getCollectionByHandle.mockResolvedValue(collection)
      serve([])

      await renderHome()

      expect(heroLink()).toHaveAttribute("href", "/es/products/estrella")
      expect(cardLinks("newsTitle")).toEqual([
        "/es/products/estrella",
        "/es/products/portauvas",
      ])
    },
  )
})
