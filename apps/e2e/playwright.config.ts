import { defineConfig, devices } from "@playwright/test"

const isCI = Boolean(process.env.CI)
const channel = process.env.E2E_CHANNEL || undefined

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  timeout: isCI ? 60_000 : 180_000,
  expect: { timeout: isCI ? 10_000 : 60_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:8000",
    trace: "on-first-retry",
    locale: "es-ES",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel },
    },
  ],
})
