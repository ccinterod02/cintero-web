import { type ErrorProject, toBrowserDsn, toTunnel } from "./dsn"

type Client = typeof import("./browser-client")

let started = false
let markReady: (client: Client) => void
const ready = new Promise<Client>((resolve) => {
  markReady = resolve
})

export function startReporting(project: ErrorProject) {
  if (started) {
    return
  }
  started = true

  import("./browser-client")
    .then((client) => {
      client.start(
        toBrowserDsn(project, window.location.origin),
        toTunnel(project),
      )
      markReady(client)
    })
    .catch(() => undefined)
}

export function reportError(error: unknown) {
  void ready.then((client) => client.capture(error))
}
