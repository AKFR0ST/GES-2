import { afterEach, describe, expect, it, vi } from 'vitest'
import { randomUuid } from './uuid'

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('randomUuid', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses crypto.randomUUID when available', () => {
    const fixed = '11111111-2222-4333-8444-555555555555'
    vi.stubGlobal('crypto', {
      randomUUID: () => fixed,
      getRandomValues: (arr: Uint8Array) => arr,
    })
    expect(randomUuid()).toBe(fixed)
  })

  it('falls back to getRandomValues when randomUUID is missing', () => {
    let n = 0
    vi.stubGlobal('crypto', {
      getRandomValues: (arr: Uint8Array) => {
        for (let i = 0; i < arr.length; i++) {
          arr[i] = (n++ * 17) & 0xff
        }
        return arr
      },
    })
    const id = randomUuid()
    expect(id).toMatch(UUID_V4)
    expect(randomUuid()).not.toBe(id)
  })

  it('produces UUID v4 without Web Crypto at all', () => {
    vi.stubGlobal('crypto', undefined)
    expect(randomUuid()).toMatch(UUID_V4)
  })
})
