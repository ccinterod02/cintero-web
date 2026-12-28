import { captureException, init, linkedErrorsIntegration } from "@sentry/node"
import { cleanEvent } from "./clean-event"

export function start(dsn: string) {
  init({
    dsn,
    defaultIntegrations: false,
    integrations: [linkedErrorsIntegration()],
    environment: process.env.NODE_ENV,
    initialScope: { tags: { app: "storefront" } },
    beforeSend: cleanEvent,
  })
}

export function capture(error: unknown, place: string) {
  captureException(error, { tags: { place } })
}
