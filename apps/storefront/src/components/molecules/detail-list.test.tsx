import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { DetailList } from "./detail-list"

describe("DetailList", () => {
  it("lists every row under the title", () => {
    render(
      <DetailList
        title="Detalles"
        rows={[
          { label: "Material", value: "PLA" },
          { label: "Peso", value: "120 g" },
        ]}
      />,
    )

    expect(
      screen.getByRole("heading", { name: "Detalles" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Material")).toBeInTheDocument()
    expect(screen.getByText("PLA")).toBeInTheDocument()
    expect(screen.getByText("120 g")).toBeInTheDocument()
  })

  it("renders nothing when there are no rows", () => {
    const { container } = render(<DetailList title="Detalles" rows={[]} />)

    expect(container).toBeEmptyDOMElement()
  })
})
