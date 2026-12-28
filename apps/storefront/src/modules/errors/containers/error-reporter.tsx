"use client"

import { useEffect } from "react"
import type { ErrorProject } from "../lib/dsn"
import { startReporting } from "../lib/reporting"

export function ErrorReporter({ publicKey, projectId }: ErrorProject) {
  useEffect(() => {
    startReporting({ publicKey, projectId })
  }, [publicKey, projectId])

  return null
}
