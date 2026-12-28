const TELEGRAM_LIMIT = 4096

type Attachment = { title?: string; title_link?: string; text?: string }
type GlitchtipAlert = { text?: string; attachments?: Attachment[] }

export const formatGlitchtipAlert = (body: unknown): string => {
  const { text, attachments } = (
    typeof body === "object" && body ? body : {}
  ) as GlitchtipAlert
  const problems = Array.isArray(attachments) ? attachments : []

  return [
    text || "GlitchTip",
    ...problems.map(({ title, text: detail, title_link }) =>
      [title, detail, title_link].filter(Boolean).join("\n"),
    ),
  ]
    .join("\n\n")
    .slice(0, TELEGRAM_LIMIT)
}
