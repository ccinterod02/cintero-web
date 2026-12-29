"use client"

import { useEffect } from "react"
import { consumeSubmittedOrder, trackEvent } from "../lib/analytics"

type OrderPlacedTrackerProps = { total: number; currencyCode: string }

export function OrderPlacedTracker({
  total,
  currencyCode,
}: OrderPlacedTrackerProps) {
  useEffect(() => {
    if (consumeSubmittedOrder()) {
      trackEvent("place_order", {
        revenue: total,
        currency: currencyCode.toUpperCase(),
      })
    }
  }, [total, currencyCode])

  return null
}
