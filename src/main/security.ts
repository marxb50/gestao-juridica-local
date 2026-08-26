const loopbackHostnames = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])

export function resolveDevelopmentRendererUrl(
  isPackaged: boolean,
  candidate: string | undefined
): string | undefined {
  if (isPackaged || !candidate) return undefined

  try {
    const url = new URL(candidate)
    const hasAllowedProtocol = url.protocol === 'http:' || url.protocol === 'https:'
    const hasEmbeddedLogin = url.username !== '' || url.password !== ''

    if (!hasAllowedProtocol || hasEmbeddedLogin || !loopbackHostnames.has(url.hostname)) {
      return undefined
    }

    return url.toString()
  } catch {
    return undefined
  }
}
