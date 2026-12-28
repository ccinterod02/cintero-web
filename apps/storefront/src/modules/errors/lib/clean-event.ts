import type { Event } from "@sentry/browser"

const hidePersonalData = (text: string) =>
  text
    .replace(/[^\s@<>"'()]+(?:@|%40)[^\s@<>"'()]+\.[a-z]{2,}/gi, "[email]")
    .replace(/[a-z]+_01[0-9a-z]+/gi, "[id]")
    .replace(/\+?\d(?: ?\d){8,}/g, "[number]")

const cleanUrl = (url: string) => hidePersonalData(url.split(/[?#]/)[0])

export function cleanEvent<T extends Event>(event: T): T {
  const {
    user: _user,
    server_name: _server,
    extra: _extra,
    breadcrumbs: _breadcrumbs,
    transaction: _transaction,
    ...cleaned
  } = event
  const { url, headers } = event.request ?? {}

  if (event.message) {
    cleaned.message = hidePersonalData(event.message)
  }
  if (event.exception?.values) {
    cleaned.exception = {
      values: event.exception.values.map((exception) => ({
        ...exception,
        ...(exception.value && { value: hidePersonalData(exception.value) }),
        ...(exception.stacktrace && {
          stacktrace: {
            ...exception.stacktrace,
            frames: exception.stacktrace.frames?.map((frame) => ({
              ...frame,
              ...(frame.filename && { filename: cleanUrl(frame.filename) }),
            })),
          },
        }),
      })),
    }
  }
  if (event.request) {
    cleaned.request = {
      ...(url && { url: cleanUrl(url) }),
      headers: {
        ...(headers?.["User-Agent"] && { "User-Agent": headers["User-Agent"] }),
        ...(headers?.Referer && { Referer: cleanUrl(headers.Referer) }),
      },
    }
  }

  return cleaned as T
}
