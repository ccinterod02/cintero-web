import {
  BrowserClient,
  captureException,
  dedupeIntegration,
  defaultStackParser,
  getCurrentScope,
  globalHandlersIntegration,
  httpContextIntegration,
  linkedErrorsIntegration,
  makeFetchTransport,
} from "@sentry/browser"
import { cleanEvent } from "./clean-event"
import { isCrawlerNoise } from "./crawler-noise"

export function start(dsn: string, tunnel: string) {
  const client = new BrowserClient({
    dsn,
    tunnel,
    transport: makeFetchTransport,
    transportOptions: { fetchOptions: { credentials: "omit" } },
    stackParser: defaultStackParser,
    integrations: [
      globalHandlersIntegration(),
      linkedErrorsIntegration(),
      dedupeIntegration(),
      httpContextIntegration(),
    ],
    environment: process.env.NODE_ENV,
    beforeSend: (event) => (isCrawlerNoise(event) ? null : cleanEvent(event)),
  })

  getCurrentScope().setClient(client)
  getCurrentScope().setTag("app", "browser")
  client.init()
}

export const capture = (error: unknown) => {
  captureException(error)
}
