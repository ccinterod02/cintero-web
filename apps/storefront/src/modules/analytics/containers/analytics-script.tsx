"use client"

import Script from "next/script"
import { hideOrderIds, sendPendingEvents } from "../lib/analytics"

if (typeof window !== "undefined") {
  window.hideOrderIds = hideOrderIds
}

export function AnalyticsScript({ websiteId }: { websiteId: string }) {
  return (
    <Script
      src="/script.js"
      data-website-id={websiteId}
      data-before-send="hideOrderIds"
      onReady={sendPendingEvents}
    />
  )
}
