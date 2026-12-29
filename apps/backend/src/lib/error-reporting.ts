import {
  captureException,
  init,
  linkedErrorsIntegration,
  type ErrorEvent,
} from "@sentry/node"

const MESSAGE_SEPARATOR = " - "

const hasQuery = (text: string) =>
  /\b(insert into|delete from)\s/i.test(text) ||
  (/\bselect\s/i.test(text) && /\sfrom\s/i.test(text)) ||
  (/\bupdate\s/i.test(text) && /\sset\s/i.test(text))

const withoutQuery = (text: string) => {
  if (!hasQuery(text)) {
    return text
  }

  const withoutValue = text.replace(/: "[^"]*"$/, ": [value]")
  const reason = withoutValue.lastIndexOf(MESSAGE_SEPARATOR)

  return reason < 0
    ? "[query]"
    : withoutValue.slice(reason + MESSAGE_SEPARATOR.length)
}

const hidePersonalData = (text: string) =>
  withoutQuery(text)
    .replace(/[^\s@<>"'()]+(?:@|%40)[^\s@<>"'()]+\.[a-z]{2,}/gi, "[email]")
    .replace(/[a-z]+_01[0-9a-z]+/gi, "[id]")
    .replace(/\+?\d(?: ?\d){8,}/g, "[number]")

const cleanEvent = ({
  server_name: _server,
  extra: _extra,
  breadcrumbs: _breadcrumbs,
  request: _request,
  user: _user,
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

const toError = (error: unknown): Error => {
  if (error instanceof Error) return error

  const { name, message, stack } = Object(error) as Partial<Error>

  return Object.assign(new Error(message ?? "Unknown error"), {
    name: name ?? "Error",
    ...(stack && { stack }),
  })
}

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

  captureException(toError(error), { tags: { app: "medusa", place } })
}
