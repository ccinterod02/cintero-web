import {
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  type Scene,
} from "three"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createModelScene } from "./model-scene"

const { renderer, loadAsync, created, surroundings } = vi.hoisted(() => ({
  renderer: {
    domElement: null as unknown as HTMLCanvasElement,
    shadowMap: {},
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    setAnimationLoop: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
    forceContextLoss: vi.fn(),
  },
  loadAsync: vi.fn(),
  created: vi.fn(),
  surroundings: [] as { texture: null; dispose: () => void }[],
}))

vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: class {
    constructor() {
      created()
      return renderer
    }
  },
  PMREMGenerator: class {
    fromScene = () => {
      surroundings.push({ texture: null, dispose: vi.fn() })
      return surroundings.at(-1)
    }
    dispose = vi.fn()
  },
}))
vi.mock("three/examples/jsm/loaders/GLTFLoader.js", () => ({
  GLTFLoader: class {
    loadAsync = loadAsync
  },
}))

const box = (name: string) => {
  const mesh = new Mesh(
    new BoxGeometry(0.1, 0.2, 0.08),
    new MeshStandardMaterial({ name }),
  )
  mesh.position.y = 0.1
  return mesh
}

describe("createModelScene", () => {
  const disconnect = vi.fn()
  let stage: HTMLElement
  let labels: Record<"x" | "y" | "z", HTMLElement>
  let piece: Object3D

  const start = async () => {
    const scene = await createModelScene({
      src: "/piece.glb",
      size: { width: 100, depth: 80, height: 200 },
      tallest: 20,
      stage,
      labels,
      format: (centimetres) => `${Math.round(centimetres * 10) / 10} cm`,
    })
    const draw = renderer.setAnimationLoop.mock.lastCall![0] as () => void
    draw()
    return { scene, draw }
  }

  const measures = () =>
    [labels.x, labels.y, labels.z].map((e) => e.textContent)

  beforeEach(() => {
    vi.clearAllMocks()
    surroundings.length = 0
    renderer.domElement = document.createElement("canvas")
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = vi.fn()
        disconnect = disconnect
      },
    )
    vi.stubGlobal("matchMedia", () => ({ matches: true }))
    stage = document.createElement("div")
    Object.defineProperties(stage, {
      clientWidth: { value: 400 },
      clientHeight: { value: 400 },
    })
    labels = {
      x: document.createElement("span"),
      y: document.createElement("span"),
      z: document.createElement("span"),
    }
    piece = new Group().add(box("cuerpo"), box("cuerpo"), box("astas"))
    loadAsync.mockResolvedValue({ scene: piece })
  })

  afterEach(() => vi.unstubAllGlobals())

  it("measures the piece in centimetres at each height", async () => {
    const { scene, draw } = await start()
    expect(measures()).toEqual(["10 cm", "20 cm", "8 cm"])

    scene.setHeight(15)
    draw()

    expect(measures()).toEqual(["7.5 cm", "15 cm", "6 cm"])
  })

  it("paints each part with its own colour", async () => {
    const { scene } = await start()

    scene.setFinishes({
      cuerpo: { hex: "#FF0000", roughness: 0.4 },
      astas: { hex: "#0000FF", roughness: 0.9 },
    })

    const paint = piece.children.map((part) => {
      const { color, roughness } = (part as Mesh)
        .material as MeshStandardMaterial
      return [color.getHexString(), roughness]
    })
    expect(paint).toEqual([
      ["ff0000", 0.4],
      ["ff0000", 0.4],
      ["0000ff", 0.9],
    ])
  })

  it("draws again only when something changes", async () => {
    const { scene, draw } = await start()
    draw()
    const before = renderer.render.mock.calls.length
    draw()
    expect(renderer.render).toHaveBeenCalledTimes(before)

    scene.showMeasures(false)
    draw()

    expect(renderer.render).toHaveBeenCalledTimes(before + 1)
    const [drawn] = renderer.render.mock.lastCall as [Scene]
    expect(drawn.children.some(({ visible }) => !visible)).toBe(true)
  })

  it("draws again when the browser gives the graphics back", async () => {
    const { scene, draw } = await start()
    draw()
    const before = renderer.render.mock.calls.length

    renderer.domElement.dispatchEvent(new Event("webglcontextrestored"))
    draw()

    expect(renderer.render).toHaveBeenCalledTimes(before + 1)
    expect(surroundings).toHaveLength(2)
    scene.dispose()
    for (const { dispose } of surroundings) {
      expect(dispose).toHaveBeenCalledTimes(1)
    }
  })

  it("takes no graphics memory when the piece cannot be loaded", async () => {
    loadAsync.mockRejectedValue(new Error("Not found"))

    await expect(start()).rejects.toThrow("Not found")

    expect(created).not.toHaveBeenCalled()
  })

  it("frees everything when it closes", async () => {
    const { scene } = await start()
    const geometry = vi.spyOn((piece.children[0] as Mesh).geometry, "dispose")
    expect(stage.querySelector("canvas")).not.toBeNull()

    scene.dispose()

    expect(renderer.setAnimationLoop).toHaveBeenLastCalledWith(null)
    expect(geometry).toHaveBeenCalled()
    expect(disconnect).toHaveBeenCalled()
    expect(renderer.dispose).toHaveBeenCalled()
    expect(renderer.forceContextLoss).toHaveBeenCalled()
    expect(stage.querySelector("canvas")).toBeNull()
  })
})
