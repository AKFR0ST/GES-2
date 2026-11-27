import { describe, expect, it } from 'vitest'

function fmtShare(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return 'н/д'
  return `${(n * 100).toLocaleString('ru-RU', { maximumFractionDigits: 1 })}%`
}

describe('dashboard formatting', () => {
  it('treats null coverage as unavailable not zero', () => {
    expect(fmtShare(null)).toBe('н/д')
    expect(fmtShare(undefined)).toBe('н/д')
  })

  it('formats ratios without clamping anomalies', () => {
    expect(fmtShare(1.25)).toContain('125')
  })
})
