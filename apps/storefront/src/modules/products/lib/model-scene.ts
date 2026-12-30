import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  DirectionalLight,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
} from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { modelRoom, type ModelSize } from "./model-room"
import type { Finishes } from "./product-model"

export type Axis = "x" | "y" | "z"

type SceneOptions = {
  src: string
  size: ModelSize
  tallest: number
  stage: HTMLElement
  labels: Record<Axis, HTMLElement>
  format: (centimetres: number) => string
}

const AXES: Axis[] = ["x", "y", "z"]
const INK = "#13221D"
const PETROL = "#1F6B6E"
const DISTANCE = 45

type Point = [number, number, number]

const lines = (points: Point[], opacity: number) =>
  new LineSegments(
    new BufferGeometry().setFromPoints(
      points.map((point) => new Vector3(...point)),
    ),
    new LineBasicMaterial({
      color: INK,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  )

const ruler = ({ x, y, z }: Record<Axis, number>) => {
  const grid: Point[] = []
  for (let i = 5; i <= x; i += 5) {
    grid.push([i, 0, 0], [i, 0, z], [i, 0, 0], [i, y, 0])
  }
  for (let i = 5; i <= z; i += 5) {
    grid.push([0, 0, i], [x, 0, i], [0, 0, i], [0, y, i])
  }
  for (let i = 5; i <= y; i += 5) {
    grid.push([0, i, 0], [x, i, 0], [0, i, 0], [0, i, z])
  }
  const mark = (i: number) => (i % 5 ? 0.22 : 0.5)
  const ticks: Point[] = []
  for (let i = 1; i <= x; i++) ticks.push([i, 0, 0], [i, mark(i), 0])
  for (let i = 1; i <= z; i++) ticks.push([0, 0, i], [0, mark(i), i])
  for (let i = 1; i <= y; i++) ticks.push([0, i, 0], [mark(i), i, 0])
  const edges: Point[] = [
    [0, 0, 0],
    [x, 0, 0],
    [0, 0, 0],
    [0, y, 0],
    [0, 0, 0],
    [0, 0, z],
  ]
  return [lines(grid, 0.09), lines(edges, 0.38), lines(ticks, 0.38)]
}

const sunlight = () => {
  const sun = new DirectionalLight("#fff6ea", 1.35)
  sun.position.set(-18, 38, 26)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 8
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 0.05
  Object.assign(sun.shadow.camera, {
    left: -32,
    right: 32,
    top: 32,
    bottom: -32,
    far: 120,
  })
  return sun
}

const floor = () => {
  const ground = new Mesh(
    new PlaneGeometry(200, 200),
    new ShadowMaterial({ opacity: 0.16 }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.02
  ground.receiveShadow = true
  return ground
}

const surroundingsOf = (renderer: WebGLRenderer) => {
  const generator = new PMREMGenerator(renderer)
  const surroundings = new RoomEnvironment()
  const environment = generator.fromScene(surroundings, 0.04)
  surroundings.dispose()
  generator.dispose()
  return environment
}

const release = (root: Object3D) =>
  root.traverse((object) => {
    if (object instanceof Mesh || object instanceof LineSegments) {
      object.geometry.dispose()
      for (const material of [object.material].flat() as Material[]) {
        material.dispose()
      }
    }
  })

const loadPiece = async (src: string) => {
  const { scene: piece } = await new GLTFLoader().loadAsync(src)
  const materials = new Map<string, MeshStandardMaterial>()
  piece.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const { name } = object.material as Material
    const material =
      materials.get(name) ?? new MeshStandardMaterial({ roughness: 0.72 })
    materials.set(name, material)
    object.castShadow = object.receiveShadow = true
    object.material = material
  })
  const natural = new Box3().setFromObject(piece).getSize(new Vector3())
  return { piece, materials, natural }
}

export async function createModelScene({
  src,
  size,
  tallest,
  stage,
  labels,
  format,
}: SceneOptions) {
  const { piece, materials, natural } = await loadPiece(src)
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  const canvas = renderer.domElement
  const { unit, room } = modelRoom(size, tallest)

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  canvas.className =
    "absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
  canvas.setAttribute("aria-hidden", "true")
  stage.prepend(canvas)

  const scene = new Scene()
  let environment = surroundingsOf(renderer)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.42
  const sun = sunlight()
  scene.add(sun, floor(), piece)

  const frame = new Group()
  const bar = () =>
    new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: PETROL }))
  const bars: Record<Axis, Mesh> = { x: bar(), y: bar(), z: bar() }
  frame.add(...ruler(room), ...Object.values(bars))
  scene.add(frame)

  const camera = new OrthographicCamera()
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.enablePan = false
  controls.minZoom = 0.8
  controls.maxZoom = 4
  controls.minPolarAngle = 0.5
  controls.maxPolarAngle = 1.5

  const target = new Vector3(0, room.y * 0.46, 0)
  const point = new Vector3()
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  let height = tallest
  let shown: number | null = null
  let stale = true

  const center = () => {
    controls.target.copy(target)
    camera.position
      .copy(target)
      .add(new Vector3(1, 0.72, 1).multiplyScalar(DISTANCE))
    camera.zoom = 1
    camera.updateProjectionMatrix()
    controls.update()
    stale = true
  }

  const fit = () => {
    const { clientWidth: width, clientHeight: tall } = stage
    if (!width || !tall) return
    renderer.setSize(width, tall, false)
    const span = Math.max(
      room.y * 0.83 + (room.x + room.z) * 0.35 + 5,
      ((room.x + room.z) * 0.72 + 7) * (tall / width),
    )
    const half = (span * width) / tall / 2
    Object.assign(camera, {
      left: -half,
      right: half,
      top: span / 2,
      bottom: -span / 2,
      near: 0.1,
      far: 200,
    })
    camera.updateProjectionMatrix()
    stale = true
  }

  const placeLabel = (axis: Axis, length: number) => {
    point.set(0, 0, 0)
    point[axis] = axis === "y" ? length : room[axis]
    frame.localToWorld(point).project(camera)
    const left = ((point.x + 1) / 2) * stage.clientWidth
    const top = ((1 - point.y) / 2) * stage.clientHeight
    const shift =
      axis === "y" ? "10px,-50%" : point.x > 0 ? "-75%,12px" : "-25%,12px"
    labels[axis].style.transform =
      `translate(${left}px,${top}px) translate(${shift})`
    labels[axis].textContent = format(length * unit)
  }

  const draw = () => {
    const moved = controls.update()
    const goal = height / unit
    const next =
      still || shown === null || Math.abs(goal - shown) < 0.005
        ? goal
        : shown + (goal - shown) * 0.14
    if (!moved && !stale && next === shown) return
    stale = false
    shown = next
    const scale = shown / natural.y
    piece.scale.setScalar(scale)
    const sideX = camera.position.x >= 0 ? 1 : -1
    const sideZ = camera.position.z >= 0 ? 1 : -1
    frame.scale.set(sideX, 1, sideZ)
    frame.position.set((-sideX * room.x) / 2, 0, (-sideZ * room.z) / 2)
    frame.updateMatrixWorld(true)
    camera.updateMatrixWorld()
    for (const axis of AXES) {
      const length = natural[axis] * scale
      bars[axis].scale.setScalar(0.09)
      bars[axis].scale[axis] = length
      bars[axis].position.set(0, 0, 0)
      bars[axis].position[axis] = length / 2
      placeLabel(axis, length)
    }
    renderer.render(scene, camera)
  }

  canvas.addEventListener("webglcontextrestored", () => {
    environment.dispose()
    environment = surroundingsOf(renderer)
    scene.environment = environment.texture
    stale = true
  })
  const observer = new ResizeObserver(fit)
  observer.observe(stage)
  fit()
  center()
  renderer.setAnimationLoop(draw)

  return {
    setHeight(centimetres: number) {
      height = centimetres
    },
    setFinishes(finishes: Finishes) {
      for (const [name, { hex, roughness }] of Object.entries(finishes)) {
        const material = materials.get(name)
        material?.color.set(hex)
        if (material) material.roughness = roughness
      }
      stale = true
    },
    showMeasures(visible: boolean) {
      frame.visible = visible
      stale = true
    },
    center,
    dispose() {
      renderer.setAnimationLoop(null)
      observer.disconnect()
      controls.dispose()
      release(scene)
      sun.dispose()
      environment.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}

export type ModelScene = Awaited<ReturnType<typeof createModelScene>>
