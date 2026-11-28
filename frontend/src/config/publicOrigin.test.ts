import { afterEach, describe, expect, it, vi } from 'vitest'

describe('publicAppOrigin', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('uses VITE_PUBLIC_APP_ORIGIN when set', async () => {
    vi.stubEnv('VITE_PUBLIC_APP_ORIGIN', 'https://example.test/')
    const { publicAppOrigin, publicVisitorAppUrl } = await import('./publicOrigin')
    expect(publicAppOrigin()).toBe('https://example.test')
    expect(publicVisitorAppUrl()).toBe('https://example.test/app')
  })
})
