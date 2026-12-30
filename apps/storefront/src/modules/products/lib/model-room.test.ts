import { describe, expect, it } from "vitest"
import { modelRoom } from "./model-room"

const deer = { width: 100, depth: 80, height: 200 }

describe("modelRoom", () => {
  it("fits the tallest size on a grid of five centimetres", () => {
    expect(modelRoom(deer, 20)).toEqual({
      unit: 1,
      room: { x: 15, y: 20, z: 10 },
    })
  })

  it("uses a finer grid for a small piece", () => {
    const { unit, room } = modelRoom(deer, 4)

    expect(unit).toBe(0.2)
    expect(room.y * unit).toBeCloseTo(4)
  })

  it("uses a wider grid for a big piece", () => {
    const { unit, room } = modelRoom(deer, 60)

    expect(unit).toBe(2)
    expect(room.y * unit).toBeCloseTo(60)
  })

  it.each([
    [{ width: 1000, depth: 1000, height: 1 }, 10],
    [{ width: 1000, depth: 1000, height: 1000 }, 400],
  ])("keeps the room small whatever the piece measures", (size, tallest) => {
    const { unit, room } = modelRoom(size, tallest)

    expect(Math.max(room.x, room.y, room.z)).toBeLessThanOrEqual(35)
    expect(room.x * unit).toBeGreaterThanOrEqual(
      (size.width * tallest) / size.height,
    )
  })

  it("measures a wide piece by its longest side", () => {
    const { unit, room } = modelRoom(
      { width: 400, depth: 100, height: 100 },
      10,
    )

    expect(unit).toBe(2)
    expect(room.x * unit).toBeGreaterThanOrEqual(40)
  })
})
