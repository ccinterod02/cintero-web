export type ErrorProject = { publicKey: string; projectId: string }

export function parseDsn(dsn: string | undefined): ErrorProject | undefined {
  if (!dsn || !URL.canParse(dsn)) {
    return undefined
  }

  const { username, pathname } = new URL(dsn)

  return { publicKey: username, projectId: pathname.slice(1) }
}

export function toBrowserDsn(
  { publicKey, projectId }: ErrorProject,
  origin: string,
) {
  const { protocol, host } = new URL(origin)

  return `${protocol}//${publicKey}@${host}/${projectId}`
}

export const toTunnel = ({ publicKey, projectId }: ErrorProject) =>
  `/api/${projectId}/envelope?sentry_version=7&sentry_key=${publicKey}`
