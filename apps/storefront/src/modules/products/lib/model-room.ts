export type ModelSize = { width: number; depth: number; height: number }

const GRID_STEPS = [1, 2, 5, 10, 20, 50]
const MOST_STEPS = 6
const UNITS_PER_STEP = 5
const MARGIN = 2

const roundUp = (units: number) =>
  Math.ceil(units / UNITS_PER_STEP - 1e-6) * UNITS_PER_STEP

export function modelRoom(size: ModelSize, tallest: number) {
  const scale = tallest / size.height
  const width = size.width * scale
  const depth = size.depth * scale
  const longest = Math.max(width, depth, tallest)
  const step =
    GRID_STEPS.find((candidate) => longest / candidate <= MOST_STEPS) ??
    GRID_STEPS[GRID_STEPS.length - 1]
  const unit = step / UNITS_PER_STEP
  return {
    unit,
    room: {
      x: roundUp(width / unit + MARGIN),
      y: roundUp(tallest / unit),
      z: roundUp(depth / unit + MARGIN),
    },
  }
}
