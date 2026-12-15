import { readFileSync } from "node:fs"
import { join } from "node:path"

type Manifest = {
  dependencies?: Record<string, string>
}

const backendRoot = join(__dirname, "..", "..")

function readManifest(path: string): Manifest {
  return JSON.parse(readFileSync(path, "utf8"))
}

describe("admin dependency versions", () => {
  const backend = readManifest(join(backendRoot, "package.json"))
  const dashboard = readManifest(
    join(backendRoot, "node_modules", "@medusajs", "dashboard", "package.json"),
  )

  const shared = Object.keys(dashboard.dependencies ?? {}).filter(
    (name) => name in (backend.dependencies ?? {}),
  )

  it("covers the packages the admin bundle shares with the backend", () => {
    expect(shared).toEqual(
      expect.arrayContaining([
        "react-router-dom",
        "@tanstack/react-query",
        "react-i18next",
        "@medusajs/ui",
      ]),
    )
  })

  it.each(shared)("pins %s to the version the dashboard declares", (name) => {
    expect(backend.dependencies?.[name]).toBe(dashboard.dependencies?.[name])
  })
})
