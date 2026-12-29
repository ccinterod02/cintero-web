type EventData = Record<string, string | number>
type TrackerPayload = { url?: string; referrer?: string }

declare global {
  interface Window {
    umami?: { track: (name: string, data?: EventData) => unknown }
    hideOrderIds?: typeof hideOrderIds
  }
}

let pendingEvents: { name: string; data: EventData }[] = []

export function trackEvent(name: string, data: EventData) {
  if (!window.umami) {
    pendingEvents.push({ name, data })
    return
  }

  try {
    window.umami.track(name, data)
  } catch {
    return
  }
}

export function sendPendingEvents() {
  const events = pendingEvents
  pendingEvents = []
  events.forEach(({ name, data }) => trackEvent(name, data))
}

const withoutOrderId = (url: string) =>
  url.replace(/(\/order\/)[^/?#]+/, "$1id")

export function hideOrderIds<T extends TrackerPayload>(
  _type: string,
  payload: T,
): T {
  return {
    ...payload,
    ...(payload.url && { url: withoutOrderId(payload.url) }),
    ...(payload.referrer && { referrer: withoutOrderId(payload.referrer) }),
  }
}

let orderSubmitted = false

export function markOrderSubmitted() {
  orderSubmitted = true
}

export function consumeSubmittedOrder() {
  const submitted = orderSubmitted
  orderSubmitted = false
  return submitted
}
