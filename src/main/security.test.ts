import { describe, expect, it } from 'vitest'
import { resolveDevelopmentRendererUrl } from './security'

describe('resolveDevelopmentRendererUrl', () => {
  it('ignores a renderer override in packaged builds', () => {
    expect(
      resolveDevelopmentRendererUrl(true, 'https://attacker.example/workspace')
    ).toBeUndefined()
  })

  it('accepts only loopback HTTP origins during development', () => {
    expect(resolveDevelopmentRendererUrl(false, 'http://localhost:5173')).toBe(
      'http://localhost:5173/'
    )
    expect(resolveDevelopmentRendererUrl(false, 'http://127.0.0.1:5173/app')).toBe(
      'http://127.0.0.1:5173/app'
    )
    expect(resolveDevelopmentRendererUrl(false, 'https://example.com')).toBeUndefined()
    expect(resolveDevelopmentRendererUrl(false, 'file:///C:/temp/renderer.html')).toBeUndefined()
  })

  it('rejects embedded login data and malformed values', () => {
    expect(resolveDevelopmentRendererUrl(false, 'http://user:secret@localhost:5173')).toBeUndefined()
    expect(resolveDevelopmentRendererUrl(false, 'not a URL')).toBeUndefined()
  })
})
