import type { Instrumentation } from "next"

export async function register() {
  const dsn = process.env.GLITCHTIP_DSN

  if (process.env.NEXT_RUNTIME === "nodejs" && dsn) {
    const { start } = await import("@modules/errors/lib/server-client")
    start(dsn)
  }
}

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.GLITCHTIP_DSN) {
    const { capture } = await import("@modules/errors/lib/server-client")
    capture(error, `${request.method} ${context.routePath}`)
  }
}
