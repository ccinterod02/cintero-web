import {
  captureException,
  init,
  linkedErrorsIntegration,
  type ErrorEvent,
} from "@sentry/node"

const withoutQuery = (text: string) =>
  /^\s*(select|insert|update|delete|with)\s/i.test(text)
    ? text.slice(text.lastIndexOf(" - ") + 3).replace(/: ".*"$/s, ": [value]")
    : text

const hidePersonalData = (text: string) =>
  withoutQuery(text)
    .replace(/[^\s@<>"'()]+@[^\s@<>"'()]+\.[a-z]{2,}/gi, "[email]")
    .replace(/\b[a-z]+_01[0-9A-Z]+/g, "[id]")

const cleanEvent = ({
  server_name: _server,
  ...event
}: ErrorEvent): ErrorEvent => ({
  ...event,
  exception: {
    values: event.exception?.values?.map((exception) => ({
      ...exception,
      value: exception.value && hidePersonalData(exception.value),
    })),
  },
})

let started = false

export const reportError = (error: unknown, place: string): void => {
  const dsn = process.env.GLITCHTIP_DSN
  if (!dsn) return

  if (!started) {
    started = true
    init({
      dsn,
      defaultIntegrations: false,
      integrations: [linkedErrorsIntegration()],
      environment: process.env.NODE_ENV,
      beforeSend: cleanEvent,
    })
  }

  captureException(error, { tags: { app: "medusa", place } })
}
