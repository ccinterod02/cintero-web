import type { Event } from "@sentry/browser"

const hidePersonalData = (text: string) =>
  text
    .replace(/[^\s@<>"'()]+@[^\s@<>"'()]+\.[a-z]{2,}/gi, "[email]")
    .replace(/\b[a-z]+_01[0-9A-Z]+/g, "[id]")

const cleanUrl = (url: string) => hidePersonalData(url.split(/[?#]/)[0])

export function cleanEvent<T extends Event>(event: T): T {
  const { user: _user, server_name: _server, ...cleaned } = event
  const { url, headers } = event.request ?? {}

  if (event.message) {
    cleaned.message = hidePersonalData(event.message)
  }
  if (event.exception?.values) {
    cleaned.exception = {
      values: event.exception.values.map((exception) => ({
        ...exception,
        ...(exception.value && { value: hidePersonalData(exception.value) }),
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
