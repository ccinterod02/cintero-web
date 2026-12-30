import { reportServerError } from "@modules/errors/lib/report-server-error"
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
  await reportServerError(error, `${request.method} ${context.routePath}`)
}
