export async function reportServerError(error: unknown, place: string) {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.GLITCHTIP_DSN) {
    const { capture } = await import("./server-client")
    capture(error, place)
  }
}
