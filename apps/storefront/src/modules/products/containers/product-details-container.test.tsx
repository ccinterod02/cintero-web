import { render, screen } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import { describe, expect, it } from "vitest"
import messages from "../../../../messages/es.json"
import { ProductDetailsContainer } from "./product-details-container"

describe("ProductDetailsContainer", () => {
  it("writes the size of the chosen variant the Spanish way", () => {
    const product = {
      id: "prod_1",
      options: [],
      variants: [
        { id: "v1", options: [], length: 10.1, width: 13.6, height: 20 },
      ],
    }

    render(
      <NextIntlClientProvider locale="es" messages={messages}>
        <ProductDetailsContainer product={product as never} />
      </NextIntlClientProvider>,
    )

    expect(screen.getByText("10,1 × 13,6 × 20 cm")).toBeInTheDocument()
  })
})
